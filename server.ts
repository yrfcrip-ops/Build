import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Stripe from 'stripe';
import { createServer as createViteServer } from 'vite';
import {
  AUTHORITATIVE_CATALOG,
  computeBuildUnitPrice,
  computeOrderTax,
  FLASH_DURATION_SECONDS,
} from './shared/catalog.ts';
import type {
  OnlinePaymentMethod,
  Order,
  OrderItemSnapshot,
  OrderStage,
  OrderTimelineEvent,
  SavedBuild,
  SavedPaymentMethod,
  ShippingAddress,
  UserProfile,
} from './shared/types.ts';

interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface PendingIntent {
  id: string;
  userId: string;
  amountCents: number;
  subtotal: number;
  shippingFee: number;
  tax: number;
  items: OrderItemSnapshot[];
  shippingAddress: ShippingAddress;
  paymentMethod: OnlinePaymentMethod;
  stripeSessionId?: string;
  orderId?: string;
  status: 'pending' | 'consumed';
  createdAt: string;
}

interface StoreData {
  users: StoredUser[];
  orders: Order[];
  pendingIntents: PendingIntent[];
}

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'kanso_session';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

const STAGE_SEQUENCE: OrderStage[] = [
  'payment_verified',
  'artisan_crafting',
  'quality_inspection',
  'shipped',
  'delivered',
];

const STAGE_META: Record<OrderStage, { title: string; detail: string; location: string }> = {
  payment_verified: {
    title: 'Online Payment Verified',
    detail: 'Digital payment settled and workshop slot reserved. Cash on Delivery disabled.',
    location: 'Kanso Payment Gateway',
  },
  artisan_crafting: {
    title: 'Artisan Crafting & Customizing',
    detail: 'Custom finish, hand-stitching, and brass monogram stamp underway at bench.',
    location: 'Kyoto & Portland Craft Bench',
  },
  quality_inspection: {
    title: 'Quality & Hardware Inspection',
    detail: 'Acoustic, PD wattage, magnetic pull, and stitch tension tolerance verified.',
    location: 'Atelier QA Lab',
  },
  shipped: {
    title: 'Shipped via Insured Express',
    detail: 'Hand-packed in recycled linen wrap and handed to express air courier.',
    location: 'Regional Transit Hub',
  },
  delivered: {
    title: 'Delivered & Signed',
    detail: 'Package delivered to recipient shipping address with digital proof.',
    location: 'Destination Address',
  },
};

function createInitialTimeline(currentStage: OrderStage, baseTimeMs: number): OrderTimelineEvent[] {
  const currentIdx = STAGE_SEQUENCE.indexOf(currentStage);
  return STAGE_SEQUENCE.map((stage, idx) => {
    const meta = STAGE_META[stage];
    const completed = idx <= currentIdx;
    const timestamp = completed
      ? new Date(baseTimeMs + idx * 1000 * 60 * 60 * 6).toISOString()
      : '';
    return {
      stage,
      title: meta.title,
      detail: meta.detail,
      timestamp,
      location: meta.location,
      completed,
    };
  });
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function signToken(payload: { sub: string; email: string; purpose?: string; exp: number }): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string, expectedPurpose?: string): { sub: string; email: string } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      sub?: string;
      email?: string;
      purpose?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.email || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    if (expectedPurpose && parsed.purpose !== expectedPurpose) return null;
    return { sub: parsed.sub, email: parsed.email };
  } catch {
    return null;
  }
}

function createSeedData(): StoreData {
  const demoUserId = 'usr_demo_maya_01';
  const now = Date.now();
  const demoAddress: ShippingAddress = {
    id: 'addr_demo_01',
    label: 'Studio Loft',
    fullName: 'Maya Lin',
    phone: '+1 (415) 555-0194',
    street: '418 Valencia St, Apt 4B',
    city: 'San Francisco',
    state: 'CA',
    postalCode: '94103',
    country: 'United States',
    isDefault: true,
  };

  const demoUser: StoredUser = {
    id: demoUserId,
    name: 'Maya Lin',
    email: 'maya.lin@atelierkanso.example',
    phone: '+1 (415) 555-0194',
    preferredMonogram: 'M.L.',
    preferredMaterial: 'Forest Pine & Brushed Brass',
    orderAlerts: true,
    addresses: [
      demoAddress,
      {
        id: 'addr_demo_02',
        label: 'Design Office',
        fullName: 'Maya Lin',
        phone: '+1 (415) 555-0194',
        street: '720 Market St, Suite 900',
        city: 'San Francisco',
        state: 'CA',
        postalCode: '94102',
        country: 'United States',
        isDefault: false,
      },
    ],
    savedPaymentMethods: [
      {
        id: 'pm_demo_01',
        type: 'card',
        label: 'Visa Platinum',
        detail: '•••• 4242 · Exp 09/28',
        isDefault: true,
      },
      {
        id: 'pm_demo_02',
        type: 'wallet',
        label: 'Apple Pay',
        detail: 'Verified Express Digital Wallet',
        isDefault: false,
      },
    ],
    savedBuilds: [
      {
        id: 'build_demo_01',
        productId: 'walnut-magsafe-valet',
        finishId: 'american-walnut',
        deviceOption: 'MagSafe iPhone + Watch + AirBuds',
        engraving: 'M.L.',
        giftWrap: true,
        savedAt: new Date(now - 86400000 * 3).toISOString(),
      },
    ],
    passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
    createdAt: new Date(now - 86400000 * 45).toISOString(),
  };

  const order1Created = now - 1000 * 60 * 60 * 14;
  const order1: Order = {
    id: 'ord_4812',
    orderNumber: 'KNS-2026-4812',
    userId: demoUserId,
    customerName: 'Maya Lin',
    customerEmail: 'maya.lin@atelierkanso.example',
    shippingAddress: demoAddress,
    items: [
      {
        productId: 'kanso-studio-airbuds',
        productName: 'Kanso Studio AirBuds Pro',
        categoryLabel: 'AirBuds & Audio',
        imageUrl: '/src/assets/images/product_airbuds_walnut_1796142512371.jpg',
        finishName: 'Walnut & Cognac Bridle',
        finishHex: '#6E472B',
        deviceOption: 'Universal Bluetooth 5.4 (ANC)',
        engraving: 'M.L.',
        giftWrap: false,
        quantity: 1,
        unitPrice: 2090,
        lineTotal: 2090,
      },
      {
        productId: 'saddle-armor-case',
        productName: 'Saddle-Stitched Armor Case',
        categoryLabel: 'Protective Cases',
        imageUrl: '/src/assets/images/product_leather_case_1796142512631.jpg',
        finishName: 'Forest Pine & Brushed Brass',
        finishHex: '#1E4D3B',
        deviceOption: 'iPhone 16 Pro / Pro Max',
        engraving: 'M.L.',
        giftWrap: true,
        quantity: 1,
        unitPrice: 869,
        lineTotal: 869,
      },
    ],
    subtotal: 2959,
    shippingFee: 0,
    tax: 236.72,
    total: 3195.72,
    paymentMethod: 'phonepe',
    paymentBrandLabel: 'PhonePe Direct → 9917855436@axl',
    paymentStatus: 'paid',
    codAllowed: false,
    transactionId: 'UTR432198765412',
    stage: 'artisan_crafting',
    artisanName: 'Kenji Takahashi',
    carrierName: 'Atelier Express Air',
    trackingCode: 'KEA-88412093-IN',
    estimatedDelivery: new Date(now + 86400000 * 3).toISOString(),
    timeline: createInitialTimeline('artisan_crafting', order1Created),
    createdAt: new Date(order1Created).toISOString(),
    updatedAt: new Date(now - 1000 * 60 * 35).toISOString(),
  };

  const order2Created = now - 86400000 * 12;
  const order2: Order = {
    id: 'ord_4705',
    orderNumber: 'KNS-2026-4705',
    userId: demoUserId,
    customerName: 'Maya Lin',
    customerEmail: 'maya.lin@atelierkanso.example',
    shippingAddress: demoAddress,
    items: [
      {
        productId: 'gan-65w-linen-charger',
        productName: '65W GaN Brass & Linen Charger',
        categoryLabel: 'Chargers & Docks',
        imageUrl: '/src/assets/images/product_gan_charger_1796142513021.jpg',
        finishName: 'Bone Ceramic & Brushed Brass',
        finishHex: '#D9D2C5',
        deviceOption: 'India BIS Plug (Type C/D) + USB-C',
        engraving: '',
        giftWrap: false,
        quantity: 1,
        unitPrice: 825,
        lineTotal: 825,
      },
    ],
    subtotal: 825,
    shippingFee: 0,
    tax: 66,
    total: 891,
    paymentMethod: 'google_pay',
    paymentBrandLabel: 'Google Pay Direct → 9917855436@axl',
    paymentStatus: 'paid',
    codAllowed: false,
    transactionId: 'UTR431088441209',
    stage: 'delivered',
    artisanName: 'Sora Watanabe',
    carrierName: 'Atelier Express Air',
    trackingCode: 'KEA-77201944-IN',
    estimatedDelivery: new Date(now - 86400000 * 7).toISOString(),
    timeline: createInitialTimeline('delivered', order2Created),
    createdAt: new Date(order2Created).toISOString(),
    updatedAt: new Date(now - 86400000 * 7).toISOString(),
  };

  return {
    users: [demoUser],
    orders: [order1, order2],
    pendingIntents: [],
  };
}

function loadStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seed = createSeedData();
    saveStore(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoreData;
    if (!Array.isArray(parsed.users) || !Array.isArray(parsed.orders)) {
      throw new Error('Malformed store');
    }
    const orders = parsed.orders.map((ord) => {
      if (ord.id === 'ord_4812' && ord.subtotal === 324) {
        const freshSeed = createSeedData().orders.find((o) => o.id === 'ord_4812');
        return freshSeed ? { ...freshSeed, stage: ord.stage, timeline: ord.timeline } : ord;
      }
      if (ord.id === 'ord_4705' && ord.subtotal === 88) {
        const freshSeed = createSeedData().orders.find((o) => o.id === 'ord_4705');
        return freshSeed ? { ...freshSeed, stage: ord.stage, timeline: ord.timeline } : ord;
      }
      return ord;
    });
    return {
      users: parsed.users,
      orders,
      pendingIntents: Array.isArray(parsed.pendingIntents) ? parsed.pendingIntents : [],
    };
  } catch {
    const seed = createSeedData();
    saveStore(seed);
    return seed;
  }
}

function saveStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, DATA_FILE);
}

const store = loadStore();

// Active SSE listeners keyed by userId or orderNumber
const userStreams = new Map<string, Set<Response>>();
const orderStreams = new Map<string, Set<Response>>();

function broadcastOrderUpdate(order: Order): void {
  const payload = `event: order_update\ndata: ${JSON.stringify(toPublicOrderProjection(order))}\n\n`;
  const orderClients = orderStreams.get(order.orderNumber.toUpperCase());
  if (orderClients) {
    for (const res of orderClients) {
      res.write(payload);
    }
  }
  const fullPayload = `event: order_update\ndata: ${JSON.stringify(order)}\n\n`;
  const userClients = userStreams.get(order.userId);
  if (userClients) {
    for (const res of userClients) {
      res.write(fullPayload);
    }
  }
}

function toPublicOrderProjection(order: Order) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    stage: order.stage,
    paymentStatus: order.paymentStatus,
    paymentBrandLabel: order.paymentBrandLabel,
    codAllowed: order.codAllowed,
    transactionId: order.transactionId,
    artisanName: order.artisanName,
    carrierName: order.carrierName,
    trackingCode: order.trackingCode,
    estimatedDelivery: order.estimatedDelivery,
    timeline: order.timeline,
    items: order.items.map((i) => ({
      productName: i.productName,
      categoryLabel: i.categoryLabel,
      finishName: i.finishName,
      finishHex: i.finishHex,
      deviceOption: i.deviceOption,
      engraving: i.engraving,
      quantity: i.quantity,
    })),
    cityRegion: `${order.shippingAddress.city}, ${order.shippingAddress.state}`,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

function sanitizeUser(user: StoredUser): UserProfile {
  const { passwordHash: _omit, ...profile } = user;
  return profile;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${60 * 60 * 24 * 7}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
}

function extractAuthUser(req: Request): StoredUser | null {
  const authHeader = req.headers.authorization;
  let token = '';
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[COOKIE_NAME] || '';
  }
  if (!token) return null;
  const verified = verifyToken(token);
  if (!verified) return null;
  return store.users.find((u) => u.id === verified.sub) || null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = extractAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  // CSRF protection when relying on cookie auth for state-changing requests
  const hasBearer =
    typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ');
  if (!hasBearer && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const xRequested = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString();
    const originMatchesHost =
      typeof origin === 'string' && host && (origin.includes(host) || origin.startsWith('http://localhost'));
    if (xRequested !== 'fetch' && !originMatchesHost) {
      res.status(403).json({ error: 'Cross-site request blocked.' });
      return;
    }
  }
  req.authUser = user;
  next();
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function validateLuhn(cardDigits: string): boolean {
  if (!/^\d{13,19}$/.test(cardDigits)) return false;
  let sum = 0;
  let alternate = false;
  for (let i = cardDigits.length - 1; i >= 0; i--) {
    let n = Number.parseInt(cardDigits[i]!, 10);
    if (alternate) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

function detectCardBrand(digits: string): string {
  if (digits.startsWith('4')) return 'Visa';
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'American Express';
  if (/^6(?:011|5)/.test(digits)) return 'Discover';
  return 'Card';
}

function validateAndPriceItems(
  rawItems: unknown,
  flashActive: boolean
): {
  items: OrderItemSnapshot[];
  subtotal: number;
  shippingFee: number;
  tax: number;
  total: number;
} | { error: string } {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 25) {
    return { error: 'Bag must contain between 1 and 25 items.' };
  }
  const snapshots: OrderItemSnapshot[] = [];
  let subtotal = 0;

  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') {
      return { error: 'Invalid bag item format.' };
    }
    const item = raw as Record<string, unknown>;
    const productId = cleanString(item.productId, 64);
    const product = AUTHORITATIVE_CATALOG.find((p) => p.id === productId);
    if (!product) {
      return { error: `Unknown product: ${productId}` };
    }
    const quantity = typeof item.quantity === 'number' && Number.isInteger(item.quantity) ? item.quantity : 0;
    if (quantity < 1 || quantity > 20) {
      return { error: 'Item quantity must be between 1 and 20.' };
    }
    const finishId = cleanString(item.finishId, 64);
    const finish = product.finishes.find((f) => f.id === finishId);
    if (!finish) {
      return { error: `Invalid finish selected for ${product.name}.` };
    }
    const deviceOption = cleanString(item.deviceOption, 80);
    if (!product.deviceOptions.includes(deviceOption)) {
      return { error: `Invalid device fit selected for ${product.name}.` };
    }
    const engraving = cleanString(item.engraving, 8).toUpperCase().replace(/[^A-Z0-9.\-& ]/g, '');
    const giftWrap = Boolean(item.giftWrap);

    const unitPrice = computeBuildUnitPrice(product, finish.id, engraving, giftWrap, flashActive);
    const lineTotal = Number((unitPrice * quantity).toFixed(2));
    subtotal = Number((subtotal + lineTotal).toFixed(2));

    snapshots.push({
      productId: product.id,
      productName: product.name,
      categoryLabel: product.categoryLabel,
      imageUrl: product.imageUrl,
      svgVariant: product.svgVariant,
      finishName: finish.name,
      finishHex: finish.swatchHex,
      deviceOption,
      engraving,
      giftWrap,
      quantity,
      unitPrice,
      lineTotal,
    });
  }

  const shippingFee = 0;
  const tax = computeOrderTax(snapshots, AUTHORITATIVE_CATALOG, flashActive);
  const total = Number((subtotal + shippingFee + tax).toFixed(2));
  return { items: snapshots, subtotal, shippingFee, tax, total };
}

function sanitizeShippingAddress(raw: unknown): ShippingAddress | null {
  if (!raw || typeof raw !== 'object') return null;
  const a = raw as Record<string, unknown>;
  const fullName = cleanString(a.fullName, 80);
  const phone = cleanString(a.phone, 24);
  const street = cleanString(a.street, 140);
  const city = cleanString(a.city, 60);
  const state = cleanString(a.state, 40);
  const postalCode = cleanString(a.postalCode, 20);
  const country = cleanString(a.country, 60) || 'United States';
  const label = cleanString(a.label, 40) || 'Delivery Address';
  if (!fullName || !phone || !street || !city || !state || !postalCode) {
    return null;
  }
  return {
    id: cleanString(a.id, 40) || `addr_${crypto.randomBytes(4).toString('hex')}`,
    label,
    fullName,
    phone,
    street,
    city,
    state,
    postalCode,
    country,
    isDefault: Boolean(a.isDefault),
  };
}

function getStripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return new Stripe(key);
}

function advanceOrderToNextStage(order: Order): boolean {
  const idx = STAGE_SEQUENCE.indexOf(order.stage);
  if (idx === -1 || idx >= STAGE_SEQUENCE.length - 1) return false;
  const nextStage = STAGE_SEQUENCE[idx + 1]!;
  const nowIso = new Date().toISOString();
  order.stage = nextStage;
  order.updatedAt = nowIso;
  order.timeline = order.timeline.map((ev) =>
    ev.stage === nextStage
      ? {
          ...ev,
          completed: true,
          timestamp: nowIso,
        }
      : ev
  );
  saveStore(store);
  broadcastOrderUpdate(order);
  return true;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  let flashWindowEndsAt = Date.now() + FLASH_DURATION_SECONDS * 1000;

  // Health & catalog
  app.get('/api/catalog', (_req, res) => {
    if (Date.now() > flashWindowEndsAt) {
      flashWindowEndsAt = Date.now() + FLASH_DURATION_SECONDS * 1000;
    }
    res.json({ products: AUTHORITATIVE_CATALOG, flashEndsAt: flashWindowEndsAt });
  });

  const MERCHANT_UPI_ID = '9917855436@axl';

  app.get('/api/payments/config', (_req, res) => {
    const stripeEnabled = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
    res.json({
      codAvailable: false,
      onlinePaymentOnly: true,
      stripeEnabled,
      merchantUpiId: MERCHANT_UPI_ID,
      supportedMethods: stripeEnabled
        ? ['stripe_checkout', 'upi', 'paytm', 'phonepe', 'card', 'apple_pay', 'google_pay']
        : ['upi', 'paytm', 'phonepe', 'card', 'apple_pay', 'google_pay'],
    });
  });

  // Auth routes
  app.post('/api/auth/register', (req, res) => {
    const name = cleanString(req.body?.name, 80);
    const email = cleanString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      res.status(400).json({
        error: 'Provide a valid name, email address, and password of at least 8 characters.',
      });
      return;
    }

    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const newUser: StoredUser = {
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      name,
      email,
      phone: '',
      preferredMonogram: name
        .split(/\s+/)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('.')
        .slice(0, 6),
      preferredMaterial: 'Forest Pine & Brushed Brass',
      orderAlerts: true,
      addresses: [],
      savedPaymentMethods: [],
      savedBuilds: [],
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    store.users.push(newUser);
    saveStore(store);

    const token = signToken({
      sub: newUser.id,
      email: newUser.email,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = cleanString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const user = store.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = signToken({
      sub: user.id,
      email: user.email,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    setSessionCookie(req, res, token);
    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/demo', (req, res) => {
    const demoUser = store.users.find((u) => u.id === 'usr_demo_maya_01');
    if (!demoUser) {
      res.status(404).json({ error: 'Demo customer profile unavailable.' });
      return;
    }
    const token = signToken({
      sub: demoUser.id,
      email: demoUser.email,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    setSessionCookie(req, res, token);
    res.json({ token, user: sanitizeUser(demoUser) });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = extractAuthUser(req);
    if (!user) {
      res.json({ user: null });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  // Customer Profile Management
  app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const name = cleanString(req.body?.name, 80);
    const phone = cleanString(req.body?.phone, 24);
    const preferredMonogram = cleanString(req.body?.preferredMonogram, 8)
      .toUpperCase()
      .replace(/[^A-Z0-9.\-& ]/g, '');
    const preferredMaterial = cleanString(req.body?.preferredMaterial, 60);

    if (!name) {
      res.status(400).json({ error: 'Customer name cannot be empty.' });
      return;
    }
    user.name = name;
    user.phone = phone;
    user.preferredMonogram = preferredMonogram;
    if (preferredMaterial) user.preferredMaterial = preferredMaterial;
    if (typeof req.body?.orderAlerts === 'boolean') {
      user.orderAlerts = req.body.orderAlerts;
    }
    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/profile/addresses', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const addr = sanitizeShippingAddress(req.body);
    if (!addr) {
      res.status(400).json({ error: 'Please complete all required address fields.' });
      return;
    }
    if (user.addresses.length >= 10) {
      res.status(400).json({ error: 'Maximum of 10 saved addresses reached.' });
      return;
    }
    if (addr.isDefault || user.addresses.length === 0) {
      user.addresses.forEach((a) => {
        a.isDefault = false;
      });
      addr.isDefault = true;
    }
    user.addresses.push(addr);
    saveStore(store);
    res.status(201).json({ user: sanitizeUser(user) });
  });

  app.patch('/api/profile/addresses/:addressId/default', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const addressId = cleanString(req.params.addressId, 40);
    const target = user.addresses.find((a) => a.id === addressId);
    if (!target) {
      res.status(404).json({ error: 'Address not found.' });
      return;
    }
    user.addresses.forEach((a) => {
      a.isDefault = a.id === addressId;
    });
    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  });

  app.delete('/api/profile/addresses/:addressId', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const addressId = cleanString(req.params.addressId, 40);
    user.addresses = user.addresses.filter((a) => a.id !== addressId);
    if (user.addresses.length > 0 && !user.addresses.some((a) => a.isDefault)) {
      user.addresses[0]!.isDefault = true;
    }
    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/profile/payment-methods', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const type = req.body?.type;
    if (type !== 'card' && type !== 'upi' && type !== 'wallet') {
      res.status(400).json({ error: 'Only digital payment methods (card, upi, wallet) are allowed.' });
      return;
    }
    const label = cleanString(req.body?.label, 40);
    const detail = cleanString(req.body?.detail, 60);
    if (!label || !detail) {
      res.status(400).json({ error: 'Payment label and masked detail are required.' });
      return;
    }
    if (user.savedPaymentMethods.length >= 6) {
      res.status(400).json({ error: 'Maximum of 6 saved payment methods reached.' });
      return;
    }
    const method: SavedPaymentMethod = {
      id: `pm_${crypto.randomBytes(4).toString('hex')}`,
      type,
      label,
      detail,
      isDefault: user.savedPaymentMethods.length === 0 || Boolean(req.body?.isDefault),
    };
    if (method.isDefault) {
      user.savedPaymentMethods.forEach((m) => {
        m.isDefault = false;
      });
    }
    user.savedPaymentMethods.push(method);
    saveStore(store);
    res.status(201).json({ user: sanitizeUser(user) });
  });

  app.delete('/api/profile/payment-methods/:pmId', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const pmId = cleanString(req.params.pmId, 40);
    user.savedPaymentMethods = user.savedPaymentMethods.filter((m) => m.id !== pmId);
    if (user.savedPaymentMethods.length > 0 && !user.savedPaymentMethods.some((m) => m.isDefault)) {
      user.savedPaymentMethods[0]!.isDefault = true;
    }
    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/profile/saved-builds', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const productId = cleanString(req.body?.productId, 64);
    const product = AUTHORITATIVE_CATALOG.find((p) => p.id === productId);
    if (!product) {
      res.status(400).json({ error: 'Product not found.' });
      return;
    }
    const finishId = cleanString(req.body?.finishId, 64);
    if (!product.finishes.some((f) => f.id === finishId)) {
      res.status(400).json({ error: 'Invalid finish option.' });
      return;
    }
    const deviceOption = cleanString(req.body?.deviceOption, 80);
    if (!product.deviceOptions.includes(deviceOption)) {
      res.status(400).json({ error: 'Invalid device option.' });
      return;
    }
    const engraving = cleanString(req.body?.engraving, 8).toUpperCase().replace(/[^A-Z0-9.\-& ]/g, '');
    const giftWrap = Boolean(req.body?.giftWrap);
    const build: SavedBuild = {
      id: `bld_${crypto.randomBytes(4).toString('hex')}`,
      productId,
      finishId,
      deviceOption,
      engraving,
      giftWrap,
      savedAt: new Date().toISOString(),
    };
    user.savedBuilds.unshift(build);
    user.savedBuilds = user.savedBuilds.slice(0, 20);
    saveStore(store);
    res.status(201).json({ user: sanitizeUser(user) });
  });

  app.delete('/api/profile/saved-builds/:buildId', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const buildId = cleanString(req.params.buildId, 40);
    user.savedBuilds = user.savedBuilds.filter((b) => b.id !== buildId);
    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  });

  // Online-only Payment & Checkout Routes
  app.post('/api/payments/create-intent', requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const rawMethod = cleanString(req.body?.paymentMethod, 32).toLowerCase();

    if (rawMethod === 'cod' || rawMethod === 'cash' || rawMethod === 'cash_on_delivery') {
      res.status(400).json({
        error: 'Cash on Delivery (COD) is not available. Only secure online payments are accepted.',
      });
      return;
    }

    const allowedMethods: OnlinePaymentMethod[] = [
      'card',
      'upi',
      'paytm',
      'phonepe',
      'apple_pay',
      'google_pay',
      'stripe_checkout',
    ];
    if (!allowedMethods.includes(rawMethod as OnlinePaymentMethod)) {
      res.status(400).json({ error: 'Unsupported payment method. Select an online digital payment method.' });
      return;
    }
    const paymentMethod = rawMethod as OnlinePaymentMethod;

    const clientWantsFlash = req.body?.flashActive !== false;
    const flashActive = clientWantsFlash && Date.now() <= flashWindowEndsAt + 30_000;

    const priced = validateAndPriceItems(req.body?.items, flashActive);
    if ('error' in priced) {
      res.status(400).json({ error: priced.error });
      return;
    }

    const shippingAddress = sanitizeShippingAddress(req.body?.shippingAddress);
    if (!shippingAddress) {
      res.status(400).json({ error: 'Complete shipping address is required for insured delivery.' });
      return;
    }

    const amountCents = Math.round(priced.total * 100);
    const intentId = `pi_${crypto.randomBytes(10).toString('hex')}`;

    const stripe = getStripeClient();
    if (paymentMethod === 'stripe_checkout') {
      if (!stripe) {
        res.status(400).json({
          error: 'Stripe Checkout requires STRIPE_SECRET_KEY in environment secrets. Please choose Card, UPI, or Digital Wallet.',
        });
        return;
      }
      const origin =
        process.env.APP_URL ||
        (req.headers.origin ? String(req.headers.origin) : `http://${req.headers.host}`);

      try {
        const session = await stripe.checkout.sessions.create({
          mode: 'payment',
          customer_email: user.email,
          line_items: [
            ...priced.items.map((item) => ({
              quantity: item.quantity,
              price_data: {
                currency: 'inr',
                unit_amount: Math.round(item.unitPrice * 100),
                product_data: {
                  name: item.productName,
                  description: `${item.finishName} · ${item.deviceOption}${
                    item.engraving ? ` · Monogram: ${item.engraving}` : ''
                  }`,
                },
              },
            })),
            ...(priced.shippingFee > 0
              ? [
                  {
                    quantity: 1,
                    price_data: {
                      currency: 'inr',
                      unit_amount: Math.round(priced.shippingFee * 100),
                      product_data: { name: 'Insured Express Shipping' },
                    },
                  },
                ]
              : []),
            {
              quantity: 1,
              price_data: {
                currency: 'inr',
                unit_amount: Math.round(priced.tax * 100),
                product_data: { name: 'Estimated GST (8%)' },
              },
            },
          ],
          success_url: `${origin}/?stripe_session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/?checkout_canceled=1`,
          metadata: {
            intentId,
            userId: user.id,
          },
        });

        const pending: PendingIntent = {
          id: intentId,
          userId: user.id,
          amountCents,
          subtotal: priced.subtotal,
          shippingFee: priced.shippingFee,
          tax: priced.tax,
          items: priced.items,
          shippingAddress,
          paymentMethod: 'stripe_checkout',
          stripeSessionId: session.id,
          status: 'pending',
          createdAt: new Date().toISOString(),
        };
        store.pendingIntents.push(pending);
        saveStore(store);

        res.json({
          mode: 'stripe_redirect',
          intentId,
          checkoutUrl: session.url,
          sessionId: session.id,
          total: priced.total,
        });
        return;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to initialize Stripe Checkout.';
        res.status(502).json({ error: message });
        return;
      }
    }

    const pending: PendingIntent = {
      id: intentId,
      userId: user.id,
      amountCents,
      subtotal: priced.subtotal,
      shippingFee: priced.shippingFee,
      tax: priced.tax,
      items: priced.items,
      shippingAddress,
      paymentMethod,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    store.pendingIntents.push(pending);
    saveStore(store);

    const upiParams = new URLSearchParams({
      pa: MERCHANT_UPI_ID,
      pn: 'Kanso Atelier',
      tr: intentId,
      tn: 'Kanso Atelier Order',
      am: priced.total.toFixed(2),
      cu: 'INR',
    });
    const universalUpiLink = `upi://pay?${upiParams.toString()}`;
    const appDeepLink =
      paymentMethod === 'paytm'
        ? `paytmmp://pay?${upiParams.toString()}`
        : paymentMethod === 'phonepe'
          ? `phonepe://pay?${upiParams.toString()}`
          : paymentMethod === 'google_pay'
            ? `tez://upi/pay?${upiParams.toString()}`
            : universalUpiLink;

    const isUpiApp =
      paymentMethod === 'upi' ||
      paymentMethod === 'paytm' ||
      paymentMethod === 'phonepe' ||
      paymentMethod === 'google_pay';

    res.json({
      mode: 'direct_digital',
      intentId,
      subtotal: priced.subtotal,
      shippingFee: priced.shippingFee,
      tax: priced.tax,
      total: priced.total,
      codAllowed: false,
      merchantUpiId: MERCHANT_UPI_ID,
      upiDeepLink: isUpiApp ? appDeepLink : undefined,
      universalUpiLink: isUpiApp ? universalUpiLink : undefined,
    });
  });

  app.get('/api/payments/intent/:intentId/status', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const intentId = cleanString(req.params.intentId, 64);
    const intent = store.pendingIntents.find((p) => p.id === intentId && p.userId === user.id);
    if (!intent) {
      res.status(404).json({ error: 'Payment intent not found.' });
      return;
    }
    const existingOrder = store.orders.find(
      (o) => o.userId === user.id && o.id === intent.orderId
    );
    res.json({
      intentId: intent.id,
      status: intent.status,
      order: existingOrder || null,
    });
  });

  app.post('/api/payments/upi-webhook', (req, res) => {
    const webhookSecret = process.env.UPI_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      res.status(503).json({ error: 'UPI webhook secret is not configured.' });
      return;
    }
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const tokenBuf = Buffer.from(token);
    const secretBuf = Buffer.from(webhookSecret);
    if (
      tokenBuf.length !== secretBuf.length ||
      !crypto.timingSafeEqual(tokenBuf, secretBuf)
    ) {
      res.status(401).json({ error: 'Invalid webhook authorization.' });
      return;
    }

    const intentId = cleanString(req.body?.intentId, 64);
    const utr = cleanString(req.body?.utr, 32).replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const status = cleanString(req.body?.status, 24).toUpperCase();

    if (!intentId || !utr || utr.length < 10) {
      res.status(400).json({ error: 'intentId and a valid UTR reference are required.' });
      return;
    }
    if (status !== 'SUCCESS' && status !== 'PAID') {
      res.status(200).json({ ignored: true });
      return;
    }

    const intent = store.pendingIntents.find((p) => p.id === intentId && p.status === 'pending');
    if (!intent) {
      res.status(404).json({ error: 'Pending payment intent not found.' });
      return;
    }
    const user = store.users.find((u) => u.id === intent.userId);
    if (!user) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }

    const txnId = `UTR-${utr}`;
    if (store.orders.some((o) => o.transactionId === txnId)) {
      res.status(409).json({ error: 'Duplicate UTR transaction already recorded.' });
      return;
    }

    const order = finalizePaidOrder(
      user,
      intent,
      `UPI Auto-Verified → ${MERCHANT_UPI_ID}`,
      txnId
    );
    res.status(201).json({ ok: true, orderId: order.id, orderNumber: order.orderNumber });
  });

  app.post('/api/payments/confirm-intent', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const intentId = cleanString(req.body?.intentId, 64);
    const intent = store.pendingIntents.find(
      (p) => p.id === intentId && p.userId === user.id && p.status === 'pending'
    );
    if (!intent) {
      res.status(404).json({ error: 'Payment session expired or not found.' });
      return;
    }

    let paymentBrandLabel = 'Digital Payment';
    let customTxnId = '';
    if (intent.paymentMethod === 'card') {
      const cardNumber = cleanString(req.body?.cardNumber, 24).replace(/\D/g, '');
      const expiry = cleanString(req.body?.expiry, 7);
      const cvc = cleanString(req.body?.cvc, 4).replace(/\D/g, '');
      const cardholderName = cleanString(req.body?.cardholderName, 80);

      if (!cardholderName) {
        res.status(400).json({ error: 'Cardholder name is required.' });
        return;
      }
      if (!validateLuhn(cardNumber)) {
        res.status(400).json({ error: 'Invalid card number. Please check the digits entered.' });
        return;
      }
      const expMatch = /^(\d{2})\/(\d{2})$/.exec(expiry);
      if (!expMatch) {
        res.status(400).json({ error: 'Enter expiry date as MM/YY.' });
        return;
      }
      const expMonth = Number.parseInt(expMatch[1]!, 10);
      const expYear = 2000 + Number.parseInt(expMatch[2]!, 10);
      const now = new Date();
      if (
        expMonth < 1 ||
        expMonth > 12 ||
        expYear < now.getFullYear() ||
        (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)
      ) {
        res.status(400).json({ error: 'Card expiration date has passed.' });
        return;
      }
      if (cvc.length < 3 || cvc.length > 4) {
        res.status(400).json({ error: 'Enter a valid 3 or 4 digit security code.' });
        return;
      }
      const brand = detectCardBrand(cardNumber);
      const last4 = cardNumber.slice(-4);
      paymentBrandLabel = `${brand} •••• ${last4}`;

      if (req.body?.saveCard && user.savedPaymentMethods.length < 6) {
        const exists = user.savedPaymentMethods.some((m) => m.detail.includes(last4));
        if (!exists) {
          user.savedPaymentMethods.push({
            id: `pm_${crypto.randomBytes(4).toString('hex')}`,
            type: 'card',
            label: brand,
            detail: `•••• ${last4} · Exp ${expiry}`,
            isDefault: user.savedPaymentMethods.length === 0,
          });
        }
      }
    } else if (
      intent.paymentMethod === 'upi' ||
      intent.paymentMethod === 'paytm' ||
      intent.paymentMethod === 'phonepe' ||
      intent.paymentMethod === 'google_pay'
    ) {
      const upiId = cleanString(req.body?.upiId, 80);
      const mobileNumber = cleanString(req.body?.mobileNumber, 15).replace(/\D/g, '');
      const qrAuthorized = Boolean(req.body?.qrAuthorized);
      const utr = cleanString(req.body?.utr, 32).replace(/[^a-zA-Z0-9]/g, '');

      const appLabel =
        intent.paymentMethod === 'paytm'
          ? 'Paytm'
          : intent.paymentMethod === 'phonepe'
            ? 'PhonePe'
            : intent.paymentMethod === 'google_pay'
              ? 'Google Pay'
              : 'UPI';

      if (utr && utr.length < 10) {
        res.status(400).json({
          error: 'Enter a valid 12-digit UPI UTR / Reference ID (at least 10 characters).',
        });
        return;
      }
      if (utr) {
        const candidateTxnId = `UTR-${utr.toUpperCase()}`;
        const duplicate = store.orders.some((o) => o.transactionId === candidateTxnId);
        if (duplicate) {
          res.status(409).json({
            error: 'This UTR number has already been used to confirm an order.',
          });
          return;
        }
        customTxnId = candidateTxnId;
      }

      if (upiId) {
        if (!/^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z0-9]{2,}$/.test(upiId)) {
          res.status(400).json({
            error: 'Enter a valid UPI ID (e.g. name@ybl, name@okicici, or name@paytm).',
          });
          return;
        }
        paymentBrandLabel = `${appLabel} (${upiId}) → ${MERCHANT_UPI_ID}`;

        if (req.body?.saveUpi && user.savedPaymentMethods.length < 6) {
          const exists = user.savedPaymentMethods.some((m) => m.detail === upiId);
          if (!exists) {
            user.savedPaymentMethods.push({
              id: `pm_${crypto.randomBytes(4).toString('hex')}`,
              type: 'upi',
              label: `${appLabel} UPI`,
              detail: upiId,
              isDefault: user.savedPaymentMethods.length === 0,
            });
          }
        }
      } else if (mobileNumber) {
        if (!/^\d{10}$/.test(mobileNumber)) {
          res.status(400).json({
            error: 'Enter a valid 10-digit Paytm, PhonePe, or Google Pay mobile number.',
          });
          return;
        }
        const masked = `••••••${mobileNumber.slice(-4)}`;
        paymentBrandLabel = `${appLabel} Direct (${masked}) → ${MERCHANT_UPI_ID}`;
      } else if (qrAuthorized || utr) {
        paymentBrandLabel = `${appLabel} App Direct → ${MERCHANT_UPI_ID}`;
      } else {
        res.status(400).json({
          error: 'Enter a UPI ID, 12-digit UTR number, or confirm payment via UPI app/QR.',
        });
        return;
      }
    } else if (intent.paymentMethod === 'apple_pay') {
      paymentBrandLabel = 'Apple Pay · Digital Wallet';
    }

    const order = finalizePaidOrder(
      user,
      intent,
      paymentBrandLabel,
      customTxnId || `TXN-${crypto.randomBytes(5).toString('hex').toUpperCase()}`
    );
    res.status(201).json({ order, user: sanitizeUser(user) });
  });

  app.post('/api/payments/verify-stripe-session', requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const sessionId = cleanString(req.body?.sessionId, 160);
    if (!sessionId) {
      res.status(400).json({ error: 'Missing Stripe session ID.' });
      return;
    }
    const existingOrder = store.orders.find(
      (o) => o.userId === user.id && o.transactionId === sessionId
    );
    if (existingOrder) {
      res.json({ order: existingOrder, user: sanitizeUser(user) });
      return;
    }
    const intent = store.pendingIntents.find(
      (p) => p.stripeSessionId === sessionId && p.userId === user.id && p.status === 'pending'
    );
    if (!intent) {
      res.status(404).json({ error: 'Pending Stripe order session not found.' });
      return;
    }
    const stripe = getStripeClient();
    if (!stripe) {
      res.status(400).json({ error: 'Stripe is not configured on this server.' });
      return;
    }
    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.payment_status !== 'paid') {
        res.status(402).json({ error: 'Stripe payment has not been completed yet.' });
        return;
      }
      const order = finalizePaidOrder(user, intent, 'Stripe Online Checkout', session.id);
      res.status(201).json({ order, user: sanitizeUser(user) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to verify Stripe payment.';
      res.status(502).json({ error: msg });
    }
  });

  function finalizePaidOrder(
    user: StoredUser,
    intent: PendingIntent,
    paymentBrandLabel: string,
    transactionId: string
  ): Order {
    intent.status = 'consumed';
    const now = Date.now();
    const orderNum = `KNS-2026-${Math.floor(5000 + Math.random() * 4999)}`;
    const artisans = ['Kenji Takahashi', 'Sora Watanabe', 'Elena Vance', 'Mateo Silva'];
    const artisanName = artisans[Math.floor(Math.random() * artisans.length)]!;

    const order: Order = {
      id: `ord_${crypto.randomBytes(5).toString('hex')}`,
      orderNumber: orderNum,
      userId: user.id,
      customerName: user.name,
      customerEmail: user.email,
      shippingAddress: intent.shippingAddress,
      items: intent.items,
      subtotal: intent.subtotal,
      shippingFee: intent.shippingFee,
      tax: intent.tax,
      total: Number((intent.amountCents / 100).toFixed(2)),
      paymentMethod: intent.paymentMethod,
      paymentBrandLabel,
      paymentStatus: 'paid',
      codAllowed: false,
      transactionId,
      stage: 'payment_verified',
      artisanName,
      carrierName: 'Atelier Express Air',
      trackingCode: `KEA-${Math.floor(10000000 + Math.random() * 89999999)}-IN`,
      estimatedDelivery: new Date(now + 86400000 * 4).toISOString(),
      timeline: createInitialTimeline('payment_verified', now),
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    };
    intent.orderId = order.id;

    // Save address if user has none yet
    if (user.addresses.length === 0) {
      user.addresses.push({ ...intent.shippingAddress, isDefault: true });
    }

    store.orders.unshift(order);
    saveStore(store);
    broadcastOrderUpdate(order);

    // Real-time workshop handoff: automatically transition from Payment Verified -> Artisan Crafting after 6s
    setTimeout(() => {
      if (order.stage === 'payment_verified') {
        advanceOrderToNextStage(order);
      }
    }, 6000);

    return order;
  }

  // Orders & Real-Time Tracking Routes
  app.get('/api/orders', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const userOrders = store.orders.filter((o) => o.userId === user.id);
    res.json({ orders: userOrders });
  });

  app.post('/api/orders/stream-ticket', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const ticket = signToken({
      sub: user.id,
      email: user.email,
      purpose: 'sse',
      exp: Date.now() + 60 * 1000,
    });
    res.json({ ticket });
  });

  app.get('/api/orders/stream', (req, res) => {
    let user = extractAuthUser(req);
    if (!user && typeof req.query.ticket === 'string') {
      const verified = verifyToken(req.query.ticket, 'sse');
      if (verified) {
        user = store.users.find((u) => u.id === verified.sub) || null;
      }
    }
    if (!user) {
      res.status(401).json({ error: 'Unauthorized stream.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const set = userStreams.get(user.id) || new Set<Response>();
    set.add(res);
    userStreams.set(user.id, set);

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    const heartbeat = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      set.delete(res);
      if (set.size === 0) userStreams.delete(user.id);
    });
  });

  app.get('/api/track/:orderNumber', (req, res) => {
    const orderNumber = cleanString(req.params.orderNumber, 40).toUpperCase();
    const order = store.orders.find((o) => o.orderNumber.toUpperCase() === orderNumber);
    if (!order) {
      res.status(404).json({ error: `Order ${orderNumber} not found.` });
      return;
    }
    res.json({ order: toPublicOrderProjection(order) });
  });

  app.get('/api/track/:orderNumber/stream', (req, res) => {
    const orderNumber = cleanString(req.params.orderNumber, 40).toUpperCase();
    const order = store.orders.find((o) => o.orderNumber.toUpperCase() === orderNumber);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const set = orderStreams.get(orderNumber) || new Set<Response>();
    set.add(res);
    orderStreams.set(orderNumber, set);

    res.write(`event: order_update\ndata: ${JSON.stringify(toPublicOrderProjection(order))}\n\n`);
    const heartbeat = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      set.delete(res);
      if (set.size === 0) orderStreams.delete(orderNumber);
    });
  });

  app.post('/api/orders/:orderId/advance', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const orderId = cleanString(req.params.orderId, 40);
    const order = store.orders.find((o) => o.id === orderId && o.userId === user.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const advanced = advanceOrderToNextStage(order);
    res.json({ advanced, order });
  });

  // Frontend Vite Dev / Production Static Serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kanso Atelier server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
