import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, Search, ShoppingBag, X } from 'lucide-react';
import {
  AUTHORITATIVE_CATALOG,
  computeProductDisplayPrice,
  FLASH_DURATION_SECONDS,
  formatINR,
  getProductOfferRate,
} from '../shared/catalog';
import type {
  CartItem,
  CustomBuildConfig,
  Order,
  Product,
  ProductCategory,
  UserProfile,
} from '../shared/types';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { CustomizerModal } from './components/CustomizerModal';
import { DashboardView } from './components/DashboardView';
import { OrderTrackingView } from './components/OrderTrackingView';
import { ProductVisual } from './components/ProductVisual';
import { api, setMemoryToken, type PaymentConfigResponse } from './lib/api';

type AppView = 'store' | 'track' | 'dashboard';
type CategoryFilter = 'all' | ProductCategory;
type FlashFilter = 'all' | 'ninety_nine' | 'one_rupee' | 'ninety_seven';

const HERO_IMAGE = '/src/assets/images/hero_atelier_collection_1796142513504.jpg';

const CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'All Goods' },
  { id: 'care', label: 'Facewash & Care' },
  { id: 'devices', label: 'Mobiles & Laptops' },
  { id: 'lighting', label: 'Mobile & Laptop LED' },
  { id: 'airbuds', label: 'AirBuds & Audio' },
  { id: 'chargers', label: 'Chargers & Docks' },
  { id: 'cases', label: 'Protective Cases' },
  { id: 'desk', label: 'Desk & Carry' },
];

function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function App() {
  const [view, setView] = useState<AppView>('store');
  const [products, setProducts] = useState<Product[]>(AUTHORITATIVE_CATALOG);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [flashFilter, setFlashFilter] = useState<FlashFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [user, setUser] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigResponse | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [bagInitialStep, setBagInitialStep] = useState<'bag' | 'checkout'>('bag');
  const [customizingProduct, setCustomizingProduct] = useState<Product | null>(null);
  const [trackedOrderNumber, setTrackedOrderNumber] = useState<string>('KNS-2026-4812');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [offerBannerVisible, setOfferBannerVisible] = useState(true);
  const [flashEndsAt, setFlashEndsAt] = useState<number>(
    () => Date.now() + FLASH_DURATION_SECONDS * 1000
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(FLASH_DURATION_SECONDS);

  const flashActive = secondsLeft > 0;

  useEffect(() => {
    const updateRemaining = () => {
      const diff = Math.max(0, Math.ceil((flashEndsAt - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [flashEndsAt]);

  function showToast(msg: string) {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  }

  // Initial bootstrap: catalog, payment config, session, and optional Stripe return
  useEffect(() => {
    void (async () => {
      try {
        const [catRes, payRes, meRes] = await Promise.all([
          api.getCatalog(),
          api.getPaymentConfig(),
          api.getMe(),
        ]);
        setProducts(catRes.products);
        if (typeof catRes.flashEndsAt === 'number' && catRes.flashEndsAt > Date.now()) {
          setFlashEndsAt(catRes.flashEndsAt);
        }
        setPaymentConfig(payRes);
        if (meRes.user) {
          setUser(meRes.user);
        }

        // Check for Stripe return redirect
        const params = new URLSearchParams(window.location.search);
        const stripeSessionId = params.get('stripe_session_id');
        if (stripeSessionId && meRes.user) {
          try {
            const verified = await api.verifyStripeSession(stripeSessionId);
            setUser(verified.user);
            setOrders((prev) => [verified.order, ...prev.filter((o) => o.id !== verified.order.id)]);
            setCart([]);
            setTrackedOrderNumber(verified.order.orderNumber);
            setView('track');
            showToast(`Online payment verified for ${verified.order.orderNumber}`);
          } catch {
            showToast('Could not verify Stripe session.');
          } finally {
            window.history.replaceState({}, '', window.location.pathname);
          }
        }
      } catch {
        // Fallback catalog already loaded
      }
    })();
  }, []);

  // Load orders & subscribe to real-time user SSE stream when authenticated
  useEffect(() => {
    if (!user) {
      setOrders([]);
      return;
    }
    let es: EventSource | null = null;
    let active = true;

    void (async () => {
      try {
        const [ordersRes, ticketRes] = await Promise.all([
          api.getOrders(),
          api.getStreamTicket(),
        ]);
        if (!active) return;
        setOrders(ordersRes.orders);

        es = new EventSource(`/api/orders/stream?ticket=${encodeURIComponent(ticketRes.ticket)}`);
        es.addEventListener('order_update', (evt) => {
          try {
            const updated = JSON.parse((evt as MessageEvent).data) as Order;
            setOrders((prev) => {
              const exists = prev.some((o) => o.id === updated.id);
              if (!exists) return [updated, ...prev];
              return prev.map((o) => (o.id === updated.id ? updated : o));
            });
          } catch {
            // ignore
          }
        });
      } catch {
        // ignore stream init failure
      }
    })();

    return () => {
      active = false;
      es?.close();
    };
  }, [user?.id]);

  const topFeaturedProducts = useMemo(() => {
    const featured = products.filter((p) => p.isTopFeatured);
    if (flashFilter === 'ninety_nine') {
      return featured.filter((p) => p.flashOfferRate === 0.99);
    }
    if (flashFilter === 'one_rupee') {
      return featured.filter((p) => typeof p.fixedFlashPrice === 'number');
    }
    if (flashFilter === 'ninety_seven') {
      return featured.filter(
        (p) => typeof p.flashOfferRate === 'number' && p.flashOfferRate < 0.99
      );
    }
    return featured;
  }, [products, flashFilter]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch = categoryFilter === 'all' || p.category === categoryFilter;
      const textMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [products, categoryFilter, searchQuery]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  function addBuildToCart(config: CustomBuildConfig, quantity = 1) {
    setCart((prev) => {
      const existing = prev.find(
        (c) =>
          c.productId === config.productId &&
          c.finishId === config.finishId &&
          c.deviceOption === config.deviceOption &&
          c.engraving === config.engraving &&
          c.giftWrap === config.giftWrap
      );
      if (existing) {
        return prev.map((c) =>
          c.id === existing.id ? { ...c, quantity: Math.min(20, c.quantity + quantity) } : c
        );
      }
      return [
        ...prev,
        {
          ...config,
          id: `${config.productId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          quantity,
        },
      ];
    });
    const prod = products.find((p) => p.id === config.productId);
    showToast(`Added ${prod?.name ?? 'custom item'} to your studio bag.`);
  }

  function handleDirectBuyBuild(config: CustomBuildConfig, quantity = 1) {
    setCart([
      {
        ...config,
        id: `${config.productId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        quantity,
      },
    ]);
    setBagInitialStep('checkout');
    setBagOpen(true);
  }

  function handleDirectBuyProduct(product: Product) {
    const defaultConfig: CustomBuildConfig = {
      productId: product.id,
      finishId: product.finishes[0]?.id ?? '',
      deviceOption: product.deviceOptions[0] ?? '',
      engraving: (user?.preferredMonogram ?? '').slice(0, 8),
      giftWrap: false,
    };
    handleDirectBuyBuild(defaultConfig, 1);
  }

  async function handleSaveBuild(config: CustomBuildConfig) {
    if (!user) {
      setCustomizingProduct(null);
      setView('dashboard');
      showToast('Sign in to save custom builds to your customer profile.');
      return;
    }
    const res = await api.saveBuild(config);
    setUser(res.user);
    showToast('Custom build saved to your dashboard.');
  }

  async function handleDemoLogin() {
    const res = await api.demoLogin();
    setMemoryToken(res.token);
    setUser(res.user);
    showToast(`Signed in as ${res.user.name}.`);
  }

  function handleNavigateCustomize() {
    setView('store');
    window.setTimeout(() => {
      document.getElementById('collection-grid')?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#141413]">
      {/* Slim Dismissible 10-Min 97% Off Offer Strip (<= 36px) */}
      {offerBannerVisible && (
        <div className="bg-[#1E4D3B] text-[#FAF9F6] h-9 px-4 flex items-center justify-center relative text-xs font-medium">
          <p className="truncate pr-8 font-mono tabular-nums">
            {flashActive
              ? `10-Min Flash: 99% Off Laptop & Mobile + ₹1 Facewash + 97% Off LED · Ends in ${formatCountdown(secondsLeft)} · Online UPI Only`
              : '89% Off Workshop Event — Facewash, Mobiles, Laptops, LED, AirBuds & Cases · Online Payment Only'}
          </p>
          <button
            type="button"
            onClick={() => setOfferBannerVisible(false)}
            aria-label="Dismiss offer banner"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#FAF9F6]/80 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Strictly 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E5E1D8]">
        <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Wordmark */}
          <button
            type="button"
            onClick={() => setView('store')}
            className="text-xl font-semibold tracking-tight text-[#141413] whitespace-nowrap shrink-0 cursor-pointer"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Kanso Atelier
          </button>

          {/* Zone 2: 4 Single-line Navigation Links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C5953]"
          >
            <button
              type="button"
              onClick={() => setView('store')}
              className={`whitespace-nowrap shrink-0 hover:text-[#141413] hover:underline underline-offset-4 transition-colors cursor-pointer ${
                view === 'store' ? 'text-[#141413] underline' : ''
              }`}
            >
              Collection
            </button>
            <button
              type="button"
              onClick={handleNavigateCustomize}
              className="whitespace-nowrap shrink-0 hover:text-[#141413] hover:underline underline-offset-4 transition-colors cursor-pointer"
            >
              Customize
            </button>
            <button
              type="button"
              onClick={() => setView('track')}
              className={`whitespace-nowrap shrink-0 hover:text-[#141413] hover:underline underline-offset-4 transition-colors cursor-pointer ${
                view === 'track' ? 'text-[#141413] underline' : ''
              }`}
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => setView('dashboard')}
              className={`whitespace-nowrap shrink-0 hover:text-[#141413] hover:underline underline-offset-4 transition-colors cursor-pointer ${
                view === 'dashboard' ? 'text-[#141413] underline' : ''
              }`}
            >
              {user ? 'Dashboard' : 'Sign In'}
            </button>
          </nav>

          {/* Zone 3: Single Primary Action Button */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setBagInitialStep('bag');
                setBagOpen(true);
              }}
              className="px-4 py-2 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-xs font-medium hover:bg-[#173D2E] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular-nums">Bag ({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Mobile Quick Links */}
        <div className="md:hidden border-t border-[#E5E1D8] px-6 py-2 flex items-center justify-between gap-4 text-xs font-medium text-[#5C5953] overflow-x-auto">
          <button
            type="button"
            onClick={() => setView('store')}
            className={`whitespace-nowrap shrink-0 ${view === 'store' ? 'text-[#141413] font-semibold' : ''}`}
          >
            Collection
          </button>
          <button
            type="button"
            onClick={handleNavigateCustomize}
            className="whitespace-nowrap shrink-0"
          >
            Customize
          </button>
          <button
            type="button"
            onClick={() => setView('track')}
            className={`whitespace-nowrap shrink-0 ${view === 'track' ? 'text-[#141413] font-semibold' : ''}`}
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className={`whitespace-nowrap shrink-0 ${view === 'dashboard' ? 'text-[#141413] font-semibold' : ''}`}
          >
            {user ? 'Dashboard' : 'Sign In'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {view === 'store' && (
          <>
            {/* Top Featured 10-Minute Showcase: ₹1 Facewash & Care + 97% Off Mobiles, Laptops & LED */}
            {products.some((p) => p.isTopFeatured) && (
              <section
                id="flash-top-showcase"
                aria-label="Top 10-Minute 99% Off Laptop and Mobile, ₹1 Deals, and 97% Off LED Showcase"
                className="max-w-[1320px] mx-auto px-6 pt-8 pb-4 space-y-5"
              >
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5E1D8] pb-4">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-[#1E4D3B] font-semibold">
                      {flashActive
                        ? 'Limited 10-Minute Release · 99% Off Laptop & Mobile · ₹1 Deals'
                        : 'Featured Release · Standard 89% Off Active'}
                    </p>
                    <h2 className="text-xl sm:text-2xl font-semibold text-[#141413] mt-0.5">
                      99% Off Laptop & Mobile + ₹1 Facewash + 97% Off LED
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
                    <div className="flex items-center gap-1 p-1 bg-[#F3F1EC] border border-[#E5E1D8] rounded-lg overflow-x-auto">
                      {[
                        { id: 'all' as const, label: 'All Flash Deals' },
                        { id: 'ninety_nine' as const, label: '99% Off Laptop & Mobile' },
                        { id: 'one_rupee' as const, label: '₹1 Only Deals' },
                        { id: 'ninety_seven' as const, label: '97% Off LED & Carry' },
                      ].map((tab) => {
                        const active = flashFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setFlashFilter(tab.id)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-white text-[#141413] shadow-xs'
                                : 'text-[#5C5953] hover:text-[#141413]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <Clock className="w-4 h-4 text-[#1E4D3B] shrink-0" />
                      <span className="text-[#5C5953]">
                        {flashActive ? 'Ends in' : 'Ended'}
                      </span>
                      {flashActive && (
                        <span className="font-mono font-semibold tabular-nums text-sm text-[#141413] bg-[#F3F1EC] border border-[#E5E1D8] px-2.5 py-1 rounded-md">
                          {formatCountdown(secondsLeft)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {topFeaturedProducts.map((product) => {
                    const isOneRupee = flashActive && typeof product.fixedFlashPrice === 'number';
                    const activeRate = getProductOfferRate(product, flashActive);
                    const offerPct = Math.round(activeRate * 100);
                    const displayPrice = computeProductDisplayPrice(product, flashActive);
                    return (
                      <article
                        key={product.id}
                        className="group bg-white border border-[#E5E1D8] rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <button
                          type="button"
                          onClick={() => setCustomizingProduct(product)}
                          className="aspect-[4/3] w-full overflow-hidden bg-[#F3F1EC] cursor-pointer text-left"
                        >
                          <ProductVisual
                            product={product}
                            finishHex={product.finishes[0]?.swatchHex}
                          />
                        </button>

                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-1.5 text-[11px] text-[#5C5953] uppercase tracking-wider">
                              <span>{product.categoryLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#1E4D3B] font-semibold">
                                {isOneRupee
                                  ? '₹1 Only (10m)'
                                  : `${offerPct}% Off${flashActive ? ' (10m)' : ''}`}
                              </span>
                            </div>
                            <div className="flex items-baseline justify-between gap-2 mt-1">
                              <h3 className="text-sm font-semibold text-[#141413]">
                                {product.name}
                              </h3>
                            </div>
                            <div className="flex items-baseline gap-2 mt-1.5">
                              <span className="text-sm font-mono font-semibold tabular-nums text-[#1E4D3B]">
                                {formatINR(displayPrice)}
                              </span>
                              <span className="text-xs font-mono tabular-nums text-[#5C5953] line-through">
                                {formatINR(product.basePrice)}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pt-3 border-t border-[#E5E1D8]">
                            <button
                              type="button"
                              onClick={() => setCustomizingProduct(product)}
                              className="px-3 py-2 rounded-lg bg-[#F3F1EC] hover:bg-[#EAE6DC] text-[#141413] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Customize
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDirectBuyProduct(product)}
                              className="flex-1 px-3 py-2 rounded-lg bg-[#1E4D3B] hover:bg-[#173D2E] text-[#FAF9F6] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Buy Now
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Section 1: Editorial Split Hero */}
            <section className="max-w-[1320px] mx-auto px-6 pt-6 pb-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-between bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl p-8 sm:p-10">
                  <div className="space-y-5">
                    <p className="text-xs uppercase tracking-wider text-[#5C5953] font-medium">
                      Handcrafted Tech & Everyday Carry
                    </p>
                    <h1
                      className="font-semibold text-[#141413] leading-[1.08] tracking-tight"
                      style={{
                        fontSize: 'clamp(2.25rem, 3.8vw, 3.5rem)',
                        textWrap: 'balance',
                      }}
                    >
                      Bespoke handmade goods for the devices you carry daily.
                    </h1>
                    <p className="text-base text-[#5C5953] leading-relaxed max-w-md">
                      Custom-built walnut AirBuds, braided 65W GaN chargers, magnetic docks, and full-grain leather protective cases. Crafted to order with verified online-only checkout and live workshop tracking.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-8">
                    <button
                      type="button"
                      onClick={handleNavigateCustomize}
                      className="px-6 py-3 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-sm font-medium hover:bg-[#173D2E] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                    >
                      <span>Customize & Shop</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('track')}
                      className="px-5 py-3 rounded-lg border border-[#E5E1D8] bg-white text-sm font-medium text-[#141413] hover:bg-[#FAF9F6] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Track an Order
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7 rounded-xl overflow-hidden border border-[#E5E1D8] bg-[#F3F1EC] min-h-[320px]">
                  <img
                    src={HERO_IMAGE}
                    alt="Handcrafted walnut AirBuds, braided brass charger, and stitched leather phone case on travertine marble"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* 4-Column Proof & Payment Policy Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
                <div className="p-5 rounded-xl bg-white border border-[#E5E1D8]">
                  <p className="text-xs uppercase tracking-wider text-[#5C5953]">Online Payment Only</p>
                  <p className="text-sm font-semibold text-[#141413] mt-1">
                    Zero Cash on Delivery
                  </p>
                  <p className="text-xs text-[#5C5953] mt-1">
                    PhonePe, Google Pay, Paytm, Direct UPI, Cards & Stripe supported.
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-white border border-[#E5E1D8]">
                  <p className="text-xs uppercase tracking-wider text-[#5C5953]">Live Telemetry</p>
                  <p className="text-sm font-semibold text-[#141413] mt-1">
                    5-Stage Order Tracking
                  </p>
                  <p className="text-xs text-[#5C5953] mt-1">
                    Real-time workshop updates from bench crafting to courier delivery.
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-white border border-[#E5E1D8]">
                  <p className="text-xs uppercase tracking-wider text-[#5C5953]">Custom Atelier</p>
                  <p className="text-sm font-semibold text-[#141413] mt-1">
                    Personal Brass Monogram
                  </p>
                  <p className="text-xs text-[#5C5953] mt-1">
                    Custom finish, device fit, and foil stamp saved in your profile.
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-white border border-[#E5E1D8]">
                  <p className="text-xs uppercase tracking-wider text-[#5C5953]">Limited Event</p>
                  <p className="text-sm font-semibold text-[#1E4D3B] mt-1">
                    89% Off Storewide Offer
                  </p>
                  <p className="text-xs text-[#5C5953] mt-1">
                    Free insured express dispatch unlocked on all online orders.
                  </p>
                </div>
              </div>
            </section>

            {/* Section 2: Featured Collection & Customizer Grid */}
            <section id="collection-grid" className="max-w-[1320px] mx-auto px-6 py-12 space-y-8">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E5E1D8] pb-6">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#5C5953]">
                    Bespoke Workshop Catalog
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
                    Facewash, Mobiles, Laptops, LED & Accessories
                  </h2>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  {/* Segmented Filter Controls */}
                  <div className="flex items-center gap-1 p-1 bg-[#F3F1EC] border border-[#E5E1D8] rounded-lg overflow-x-auto">
                    {CATEGORY_TABS.map((tab) => {
                      const active = categoryFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setCategoryFilter(tab.id)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-white text-[#141413] shadow-xs'
                              : 'text-[#5C5953] hover:text-[#141413]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Search Input */}
                  <div className="relative sm:w-56">
                    <Search className="w-4 h-4 text-[#5C5953] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search accessories..."
                      aria-label="Search accessories"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E5E1D8] bg-white text-xs text-[#141413] focus:outline-none focus:border-[#1E4D3B]"
                    />
                  </div>
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="py-16 text-center bg-white border border-[#E5E1D8] rounded-xl">
                  <p className="text-sm font-medium text-[#141413]">
                    No handmade items match that filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('all');
                      setSearchQuery('');
                    }}
                    className="mt-3 text-xs font-medium text-[#1E4D3B] hover:underline cursor-pointer"
                  >
                    Reset Catalog Filter
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                  {filteredProducts.map((product) => {
                    const isOneRupee = flashActive && typeof product.fixedFlashPrice === 'number';
                    const activeRate = getProductOfferRate(product, flashActive);
                    const offerPct = Math.round(activeRate * 100);
                    const displayPrice = computeProductDisplayPrice(product, flashActive);
                    return (
                    <article
                      key={product.id}
                      className="group bg-white border border-[#E5E1D8] rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <button
                        type="button"
                        onClick={() => setCustomizingProduct(product)}
                        className="aspect-[4/3] w-full overflow-hidden bg-[#F3F1EC] cursor-pointer text-left"
                      >
                        <ProductVisual
                          product={product}
                          finishHex={product.finishes[0]?.swatchHex}
                        />
                      </button>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-[#5C5953] uppercase tracking-wider">
                            <span>{product.categoryLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{product.availability}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#1E4D3B] font-semibold">
                              {isOneRupee
                                ? '₹1 Only (10m)'
                                : `${offerPct}% Off${flashActive && product.flashOfferRate ? ' (10m)' : ''}`}
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between gap-3 mt-1.5">
                            <h3 className="text-base font-semibold text-[#141413]">
                              {product.name}
                            </h3>
                            <div className="flex items-baseline gap-1.5 shrink-0">
                              <span className="text-xs font-mono tabular-nums text-[#5C5953] line-through">
                                {formatINR(product.basePrice)}
                              </span>
                              <span className="text-[15px] font-mono font-semibold tabular-nums text-[#1E4D3B]">
                                {formatINR(displayPrice)}
                              </span>
                            </div>
                          </div>
                          <p className="text-xs text-[#5C5953] mt-1.5 leading-relaxed">
                            {product.tagline}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E5E1D8]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {product.finishes.map((f) => (
                              <span
                                key={f.id}
                                title={f.name}
                                className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: f.swatchHex }}
                              />
                            ))}
                            <span className="text-[11px] text-[#5C5953] ml-1 truncate">
                              {product.finishes.length} finishes
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setCustomizingProduct(product)}
                              className="px-3 py-1.5 rounded-lg bg-[#F3F1EC] hover:bg-[#EAE6DC] text-[#141413] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Customize
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDirectBuyProduct(product)}
                              className="px-3.5 py-1.5 rounded-lg bg-[#1E4D3B] hover:bg-[#173D2E] text-[#FAF9F6] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Buy Now
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 3: Craftsmanship & Digital Checkout Architecture */}
            <section className="max-w-[1320px] mx-auto px-6 py-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl p-8 sm:p-10">
                <div className="lg:col-span-7 flex flex-col justify-center space-y-4">
                  <p className="text-xs uppercase tracking-wider text-[#5C5953] font-medium">
                    Workshop Guarantee & Digital Settlement
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#141413]">
                    Built to order only after verified digital payment.
                  </h2>
                  <p className="text-sm sm:text-base text-[#5C5953] leading-relaxed max-w-2xl">
                    Every AirBuds case, GaN power block, and stitched leather shell is cut and assembled individually for your device model and monogram. Because raw hides and walnut blanks are allocated per order, Cash on Delivery (COD) is disabled—all purchases settle securely online and enter live workshop tracking immediately.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setView('dashboard')}
                      className="px-5 py-2.5 rounded-lg bg-[#141413] text-[#FAF9F6] text-xs font-medium hover:bg-[#2C2C2A] transition-colors cursor-pointer"
                    >
                      Open Customer Dashboard
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('track')}
                      className="px-5 py-2.5 rounded-lg bg-white border border-[#E5E1D8] text-xs font-medium text-[#141413] hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                    >
                      Inspect Live Order KNS-2026-4812
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-[#E5E1D8] rounded-xl p-6 flex flex-col justify-between space-y-4">
                  <h3 className="text-sm font-semibold text-[#141413]">
                    Included with Every Commission
                  </h3>
                  <ul className="space-y-3 text-xs text-[#5C5953]">
                    <li className="flex justify-between border-b border-[#E5E1D8] pb-2">
                      <span>Payment Policy</span>
                      <span className="font-medium text-[#141413]">100% Online · No COD</span>
                    </li>
                    <li className="flex justify-between border-b border-[#E5E1D8] pb-2">
                      <span>Accepted Methods</span>
                      <span className="font-medium text-[#141413]">PhonePe · Google Pay · Paytm · UPI · Cards</span>
                    </li>
                    <li className="flex justify-between border-b border-[#E5E1D8] pb-2">
                      <span>Tracking Protocol</span>
                      <span className="font-medium text-[#141413]">Real-Time SSE Updates</span>
                    </li>
                    <li className="flex justify-between">
                      <span>Profile Preferences</span>
                      <span className="font-medium text-[#141413]">Saved Monograms & Addresses</span>
                    </li>
                  </ul>
                </div>
              </div>
            </section>
          </>
        )}

        {view === 'track' && (
          <OrderTrackingView
            user={user}
            orders={orders}
            initialOrderNumber={trackedOrderNumber}
            onOrderAdvanced={(updated) => {
              setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
              showToast(`Order ${updated.orderNumber} moved to ${updated.stage.replace('_', ' ')}.`);
            }}
          />
        )}

        {view === 'dashboard' && (
          <DashboardView
            user={user}
            orders={orders}
            products={products}
            flashActive={flashActive}
            onAuthenticated={(token, loggedInUser) => {
              setMemoryToken(token);
              setUser(loggedInUser);
              showToast(`Welcome, ${loggedInUser.name}.`);
            }}
            onUserUpdated={(updated) => setUser(updated)}
            onLogout={async () => {
              await api.logout();
              setMemoryToken(null);
              setUser(null);
              showToast('Signed out.');
            }}
            onTrackOrder={(orderNumber) => {
              setTrackedOrderNumber(orderNumber);
              setView('track');
            }}
            onAddBuildToBag={(build) => {
              handleDirectBuyBuild(build, 1);
            }}
            onDemoLogin={handleDemoLogin}
          />
        )}
      </main>

      {/* Section 4: Clean Footer */}
      <footer className="border-t border-[#E5E1D8] bg-[#FAF9F6] mt-12">
        <div className="max-w-[1320px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5C5953]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-[#141413]">Kanso Atelier</span>
            <span aria-hidden="true">·</span>
            <span>Handmade Tech Goods & Accessories</span>
            <span aria-hidden="true">·</span>
            <span>Online Digital Payments Only (No COD)</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setView('store')}
              className="hover:text-[#141413] cursor-pointer"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => setView('track')}
              className="hover:text-[#141413] cursor-pointer"
            >
              Order Tracker
            </button>
            <button
              type="button"
              onClick={() => setView('dashboard')}
              className="hover:text-[#141413] cursor-pointer"
            >
              Customer Profile
            </button>
          </div>
        </div>
      </footer>

      {/* Customizer Studio Modal */}
      <CustomizerModal
        product={customizingProduct}
        defaultMonogram={user?.preferredMonogram ?? ''}
        flashActive={flashActive}
        onClose={() => setCustomizingProduct(null)}
        onAddToBag={(config, qty) => addBuildToCart(config, qty)}
        onDirectBuy={(config, qty) => handleDirectBuyBuild(config, qty)}
        onSaveBuild={handleSaveBuild}
      />

      {/* Slide-Over Bag & Online-Only Checkout */}
      <CartCheckoutDrawer
        open={bagOpen}
        initialStep={bagInitialStep}
        flashActive={flashActive}
        onClose={() => setBagOpen(false)}
        cart={cart}
        products={products}
        user={user}
        paymentConfig={paymentConfig}
        onUpdateQuantity={(itemId, delta) =>
          setCart((prev) =>
            prev
              .map((item) =>
                item.id === itemId ? { ...item, quantity: item.quantity + delta } : item
              )
              .filter((item) => item.quantity > 0)
          )
        }
        onRemoveItem={(itemId) =>
          setCart((prev) => prev.filter((item) => item.id !== itemId))
        }
        onClearCart={() => setCart([])}
        onUserUpdated={(updated) => setUser(updated)}
        onOrderCreated={(order) => {
          setOrders((prev) => [order, ...prev]);
          setTrackedOrderNumber(order.orderNumber);
          setView('track');
          showToast(`Payment verified! Tracking order ${order.orderNumber} live.`);
        }}
        onDemoLogin={handleDemoLogin}
        onNavigateDashboard={() => setView('dashboard')}
      />

      {/* Subtle Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg bg-[#141413] text-[#FAF9F6] text-xs font-medium shadow-lg border border-white/10"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
