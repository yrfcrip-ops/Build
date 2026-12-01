import type {
  CartItem,
  CustomBuildConfig,
  OnlinePaymentMethod,
  Order,
  Product,
  ShippingAddress,
  UserProfile,
} from '../../shared/types';

// Strictly in-memory session token (never persisted to localStorage or sessionStorage)
let memoryToken: string | null = null;

export function setMemoryToken(token: string | null): void {
  memoryToken = token;
}

export function getMemoryToken(): string | null {
  return memoryToken;
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'fetch');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export interface PaymentConfigResponse {
  codAvailable: boolean;
  onlinePaymentOnly: boolean;
  stripeEnabled: boolean;
  merchantUpiId?: string;
  supportedMethods: OnlinePaymentMethod[];
}

export const api = {
  getCatalog: () => apiRequest<{ products: Product[]; flashEndsAt: number }>('/api/catalog'),
  getPaymentConfig: () => apiRequest<PaymentConfigResponse>('/api/payments/config'),

  getMe: () => apiRequest<{ user: UserProfile | null }>('/api/auth/me'),
  login: (email: string, password: string) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (name: string, email: string, password: string) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  demoLogin: () =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/demo', {
      method: 'POST',
    }),
  logout: () =>
    apiRequest<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  updateProfile: (payload: {
    name: string;
    phone: string;
    preferredMonogram: string;
    preferredMaterial: string;
    orderAlerts: boolean;
  }) =>
    apiRequest<{ user: UserProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  addAddress: (address: Omit<ShippingAddress, 'id'>) =>
    apiRequest<{ user: UserProfile }>('/api/profile/addresses', {
      method: 'POST',
      body: JSON.stringify(address),
    }),
  setDefaultAddress: (addressId: string) =>
    apiRequest<{ user: UserProfile }>(`/api/profile/addresses/${encodeURIComponent(addressId)}/default`, {
      method: 'PATCH',
    }),
  deleteAddress: (addressId: string) =>
    apiRequest<{ user: UserProfile }>(`/api/profile/addresses/${encodeURIComponent(addressId)}`, {
      method: 'DELETE',
    }),

  addPaymentMethod: (payload: { type: 'card' | 'upi' | 'wallet'; label: string; detail: string; isDefault?: boolean }) =>
    apiRequest<{ user: UserProfile }>('/api/profile/payment-methods', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deletePaymentMethod: (pmId: string) =>
    apiRequest<{ user: UserProfile }>(`/api/profile/payment-methods/${encodeURIComponent(pmId)}`, {
      method: 'DELETE',
    }),

  saveBuild: (build: CustomBuildConfig) =>
    apiRequest<{ user: UserProfile }>('/api/profile/saved-builds', {
      method: 'POST',
      body: JSON.stringify(build),
    }),
  deleteSavedBuild: (buildId: string) =>
    apiRequest<{ user: UserProfile }>(`/api/profile/saved-builds/${encodeURIComponent(buildId)}`, {
      method: 'DELETE',
    }),

  getOrders: () => apiRequest<{ orders: Order[] }>('/api/orders'),
  getStreamTicket: () =>
    apiRequest<{ ticket: string }>('/api/orders/stream-ticket', {
      method: 'POST',
    }),
  trackPublicOrder: (orderNumber: string) =>
    apiRequest<{ order: ReturnType<typeof Object> & Record<string, unknown> }>(
      `/api/track/${encodeURIComponent(orderNumber)}`
    ),
  advanceOrderStage: (orderId: string) =>
    apiRequest<{ advanced: boolean; order: Order }>(`/api/orders/${encodeURIComponent(orderId)}/advance`, {
      method: 'POST',
    }),

  createPaymentIntent: (payload: {
    paymentMethod: OnlinePaymentMethod;
    items: Pick<CartItem, 'productId' | 'finishId' | 'deviceOption' | 'engraving' | 'giftWrap' | 'quantity'>[];
    shippingAddress: ShippingAddress;
    flashActive?: boolean;
  }) =>
    apiRequest<{
      mode: 'stripe_redirect' | 'direct_digital';
      intentId: string;
      checkoutUrl?: string;
      sessionId?: string;
      subtotal?: number;
      shippingFee?: number;
      tax?: number;
      total: number;
      upiDeepLink?: string;
      universalUpiLink?: string;
    }>('/api/payments/create-intent', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  confirmPaymentIntent: (payload: {
    intentId: string;
    cardNumber?: string;
    expiry?: string;
    cvc?: string;
    cardholderName?: string;
    saveCard?: boolean;
    upiId?: string;
    mobileNumber?: string;
    qrAuthorized?: boolean;
    utr?: string;
    saveUpi?: boolean;
  }) =>
    apiRequest<{ order: Order; user: UserProfile }>('/api/payments/confirm-intent', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyStripeSession: (sessionId: string) =>
    apiRequest<{ order: Order; user: UserProfile }>('/api/payments/verify-stripe-session', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    }),

  getPaymentIntentStatus: (intentId: string) =>
    apiRequest<{ intentId: string; status: 'pending' | 'consumed'; order: Order | null }>(
      `/api/payments/intent/${encodeURIComponent(intentId)}/status`
    ),
};
