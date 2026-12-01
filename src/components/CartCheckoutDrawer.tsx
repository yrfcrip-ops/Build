import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Lock,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  computeBuildOriginalUnitPrice,
  computeBuildUnitPrice,
  computeOrderTax,
  formatINR,
} from '../../shared/catalog';
import type {
  CartItem,
  OnlinePaymentMethod,
  Order,
  Product,
  ShippingAddress,
  UserProfile,
} from '../../shared/types';
import { api, type PaymentConfigResponse } from '../lib/api';
import { ProductVisual } from './ProductVisual';

interface CartCheckoutDrawerProps {
  open: boolean;
  initialStep?: 'bag' | 'checkout';
  flashActive?: boolean;
  onClose: () => void;
  cart: CartItem[];
  products: Product[];
  user: UserProfile | null;
  paymentConfig: PaymentConfigResponse | null;
  onUpdateQuantity: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onClearCart: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onOrderCreated: (order: Order) => void;
  onDemoLogin: () => Promise<void>;
  onNavigateDashboard: () => void;
}

interface PendingUpiSession {
  intentId: string;
  method: OnlinePaymentMethod;
  total: number;
  upiDeepLink: string;
  universalUpiLink: string;
  qrDataUrl: string;
}

function formatCardDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiryDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
}

function getUpiAppLabel(method: OnlinePaymentMethod): string {
  if (method === 'phonepe') return 'PhonePe';
  if (method === 'google_pay') return 'Google Pay';
  if (method === 'paytm') return 'Paytm';
  return 'UPI App';
}

function isUpiAppMethod(method: OnlinePaymentMethod): boolean {
  return (
    method === 'upi' ||
    method === 'phonepe' ||
    method === 'google_pay' ||
    method === 'paytm'
  );
}

function buildAppSpecificDeepLink(
  method: OnlinePaymentMethod,
  merchantUpiId: string,
  intentId: string,
  amount: number
): string {
  const params = new URLSearchParams({
    pa: merchantUpiId,
    pn: 'Kanso Atelier',
    tr: intentId,
    tn: 'Kanso Atelier Order',
    am: amount.toFixed(2),
    cu: 'INR',
  });
  if (method === 'phonepe') return `phonepe://pay?${params.toString()}`;
  if (method === 'google_pay') return `tez://upi/pay?${params.toString()}`;
  if (method === 'paytm') return `paytmmp://pay?${params.toString()}`;
  return `upi://pay?${params.toString()}`;
}

function triggerDeepLinkNavigation(href: string): void {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function CartCheckoutDrawer({
  open,
  initialStep = 'bag',
  flashActive = true,
  onClose,
  cart,
  products,
  user,
  paymentConfig,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onUserUpdated,
  onOrderCreated,
  onDemoLogin,
  onNavigateDashboard,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout'>(initialStep);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('new');
  const [addrLabel, setAddrLabel] = useState('Home');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('India');

  const [paymentMethod, setPaymentMethod] = useState<OnlinePaymentMethod>('phonepe');
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [saveCard, setSaveCard] = useState(true);
  const [upiMode, setUpiMode] = useState<'vpa' | 'mobile' | 'qr'>('qr');
  const [upiId, setUpiId] = useState('');
  const [upiMobile, setUpiMobile] = useState('');
  const [saveUpi, setSaveUpi] = useState(true);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [previewQrUrl, setPreviewQrUrl] = useState<string>('');
  const [pendingUpi, setPendingUpi] = useState<PendingUpiSession | null>(null);
  const [utrInput, setUtrInput] = useState('');
  const autoConfirmTriggeredRef = useRef<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const merchantUpiId = paymentConfig?.merchantUpiId || '9917855436@axl';

  useEffect(() => {
    if (open) {
      setStep(initialStep);
      setError(null);
    } else {
      setStep('bag');
      setPendingUpi(null);
      setUtrInput('');
      autoConfirmTriggeredRef.current = null;
      setError(null);
    }
  }, [open, initialStep]);

  useEffect(() => {
    if (user) {
      const def = user.addresses.find((a) => a.isDefault) || user.addresses[0];
      if (def) {
        setSelectedAddressId(def.id);
      } else {
        setSelectedAddressId('new');
        setFullName(user.name);
        setPhone(user.phone);
      }
      setCardholderName((prev) => prev || user.name);
    }
  }, [user]);

  const resolvedItems = cart
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      const finish = product.finishes.find((f) => f.id === item.finishId) ?? product.finishes[0]!;
      const originalUnitPrice = computeBuildOriginalUnitPrice(
        product,
        finish.id,
        item.engraving,
        item.giftWrap
      );
      const unitPrice = computeBuildUnitPrice(
        product,
        finish.id,
        item.engraving,
        item.giftWrap,
        flashActive
      );
      return {
        item,
        product,
        finish,
        originalUnitPrice,
        unitPrice,
        lineTotal: Number((unitPrice * item.quantity).toFixed(2)),
        originalLineTotal: Number((originalUnitPrice * item.quantity).toFixed(2)),
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const originalSubtotal = Number(
    resolvedItems.reduce((sum, x) => sum + x.originalLineTotal, 0).toFixed(2)
  );
  const subtotal = Number(resolvedItems.reduce((sum, x) => sum + x.lineTotal, 0).toFixed(2));
  const offerSavings = Number((originalSubtotal - subtotal).toFixed(2));
  const shippingFee = 0;
  const tax = computeOrderTax(
    resolvedItems.map((x) => ({ productId: x.product.id, lineTotal: x.lineTotal })),
    products,
    flashActive
  );
  const total = Number((subtotal + shippingFee + tax).toFixed(2));

  useEffect(() => {
    if (!open || step !== 'checkout' || total <= 0) return;
    const upiParams = new URLSearchParams({
      pa: merchantUpiId,
      pn: 'Kanso Atelier',
      tn: 'Kanso Atelier Order',
      am: total.toFixed(2),
      cu: 'INR',
    });
    const uri = `upi://pay?${upiParams.toString()}`;
    let cancelled = false;
    void QRCode.toDataURL(uri, {
      width: 220,
      margin: 1,
      color: { dark: '#141413', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setPreviewQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreviewQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, step, total, merchantUpiId]);

  // Automatic confirmation listener: polls server intent status + checks on tab return
  useEffect(() => {
    if (!open || !pendingUpi) return;
    let cancelled = false;

    const checkServerStatus = async () => {
      try {
        const res = await api.getPaymentIntentStatus(pendingUpi.intentId);
        if (!cancelled && res.status === 'consumed' && res.order) {
          onClearCart();
          setPendingUpi(null);
          setUtrInput('');
          onOrderCreated(res.order);
          onClose();
        }
      } catch {
        // ignore transient poll error
      }
    };

    const intervalId = window.setInterval(() => {
      void checkServerStatus();
    }, 2500);

    const onReturnFromApp = () => {
      if (document.visibilityState === 'visible') {
        void checkServerStatus();
      }
    };
    window.addEventListener('focus', checkServerStatus);
    document.addEventListener('visibilitychange', onReturnFromApp);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', checkServerStatus);
      document.removeEventListener('visibilitychange', onReturnFromApp);
    };
  }, [open, pendingUpi?.intentId]);

  if (!open) return null;

  function resolveShippingAddress(): ShippingAddress | null {
    if (user && selectedAddressId !== 'new') {
      return user.addresses.find((a) => a.id === selectedAddressId) || null;
    }
    if (
      !fullName.trim() ||
      !phone.trim() ||
      !street.trim() ||
      !city.trim() ||
      !stateCode.trim() ||
      !postalCode.trim()
    ) {
      return null;
    }
    return {
      id: 'new_addr',
      label: addrLabel.trim() || 'Delivery Address',
      fullName: fullName.trim(),
      phone: phone.trim(),
      street: street.trim(),
      city: city.trim(),
      state: stateCode.trim(),
      postalCode: postalCode.trim(),
      country: country.trim() || 'India',
      isDefault: true,
    };
  }

  async function handleConfirmPendingUpi(overrideUtr?: string) {
    if (!pendingUpi) return;
    const effectiveUtr = (overrideUtr ?? utrInput).trim();
    setError(null);
    setSubmitting(true);
    try {
      const confirmRes = await api.confirmPaymentIntent({
        intentId: pendingUpi.intentId,
        upiId: upiMode === 'vpa' && upiId.trim() ? upiId.trim() : undefined,
        mobileNumber: upiMode === 'mobile' && upiMobile.trim() ? upiMobile.trim() : undefined,
        qrAuthorized: true,
        utr: effectiveUtr || undefined,
        saveUpi: upiMode === 'vpa' ? saveUpi : false,
      });

      onUserUpdated(confirmRes.user);
      onClearCart();
      setPendingUpi(null);
      setUtrInput('');
      autoConfirmTriggeredRef.current = null;
      onOrderCreated(confirmRes.order);
      onClose();
    } catch (err) {
      autoConfirmTriggeredRef.current = null;
      setError(err instanceof Error ? err.message : 'Could not confirm UPI settlement.');
    } finally {
      setSubmitting(false);
    }
  }

  async function initiateAndOpenUpiApp(targetMethod: OnlinePaymentMethod) {
    setError(null);
    if (!user) {
      setError('Please sign in or use Demo Customer Sign-In before opening your UPI app.');
      return;
    }
    const address = resolveShippingAddress();
    if (!address) {
      setError('Please select a saved shipping address or complete all delivery fields first.');
      return;
    }

    setPaymentMethod(targetMethod);
    setSubmitting(true);
    try {
      const intentRes = await api.createPaymentIntent({
        paymentMethod: targetMethod,
        items: cart.map((c) => ({
          productId: c.productId,
          finishId: c.finishId,
          deviceOption: c.deviceOption,
          engraving: c.engraving,
          giftWrap: c.giftWrap,
          quantity: c.quantity,
        })),
        shippingAddress: address,
        flashActive,
      });

      const universalLink =
        intentRes.universalUpiLink ||
        `upi://pay?pa=${encodeURIComponent(merchantUpiId)}&pn=Kanso%20Atelier&tr=${encodeURIComponent(intentRes.intentId)}&tn=Kanso%20Atelier%20Order&am=${intentRes.total.toFixed(2)}&cu=INR`;
      const deepLink = intentRes.upiDeepLink || universalLink;

      const qrDataUrl = await QRCode.toDataURL(universalLink, {
        width: 240,
        margin: 1,
        color: { dark: '#141413', light: '#FFFFFF' },
      }).catch(() => previewQrUrl);

      setPendingUpi({
        intentId: intentRes.intentId,
        method: targetMethod,
        total: intentRes.total,
        upiDeepLink: deepLink,
        universalUpiLink: universalLink,
        qrDataUrl,
      });

      // Open the chosen real UPI payment app immediately
      triggerDeepLinkNavigation(deepLink);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open payment app.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePayOnline(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!user) {
      setError('Please sign in or use Demo Customer Sign-In before completing online payment.');
      return;
    }
    const address = resolveShippingAddress();
    if (!address) {
      setError('Please select a saved shipping address or complete all delivery fields.');
      return;
    }

    if (isUpiAppMethod(paymentMethod)) {
      await initiateAndOpenUpiApp(paymentMethod);
      return;
    }

    setSubmitting(true);
    try {
      const intentRes = await api.createPaymentIntent({
        paymentMethod,
        items: cart.map((c) => ({
          productId: c.productId,
          finishId: c.finishId,
          deviceOption: c.deviceOption,
          engraving: c.engraving,
          giftWrap: c.giftWrap,
          quantity: c.quantity,
        })),
        shippingAddress: address,
        flashActive,
      });

      if (intentRes.mode === 'stripe_redirect' && intentRes.checkoutUrl) {
        window.location.assign(intentRes.checkoutUrl);
        return;
      }

      const confirmRes = await api.confirmPaymentIntent({
        intentId: intentRes.intentId,
        cardNumber: paymentMethod === 'card' ? cardNumber : undefined,
        expiry: paymentMethod === 'card' ? expiry : undefined,
        cvc: paymentMethod === 'card' ? cvc : undefined,
        cardholderName: paymentMethod === 'card' ? cardholderName : undefined,
        saveCard: paymentMethod === 'card' ? saveCard : false,
      });

      onUserUpdated(confirmRes.user);
      onClearCart();
      onOrderCreated(confirmRes.order);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment could not be completed.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleUtrChange(raw: string) {
    const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    setUtrInput(cleaned);
    // Automatically confirm as soon as a 12-digit NPCI UTR is entered
    if (
      pendingUpi &&
      /^\d{12}$/.test(cleaned) &&
      !submitting &&
      autoConfirmTriggeredRef.current !== cleaned
    ) {
      autoConfirmTriggeredRef.current = cleaned;
      void handleConfirmPendingUpi(cleaned);
    }
  }

  const directQrPreviewHref = `${
    paymentMethod === 'paytm'
      ? 'paytmmp://pay'
      : paymentMethod === 'phonepe'
        ? 'phonepe://pay'
        : paymentMethod === 'google_pay'
          ? 'tez://upi/pay'
          : 'upi://pay'
  }?pa=${encodeURIComponent(merchantUpiId)}&pn=Kanso%20Atelier&tn=Kanso%20Atelier%20Order&am=${total.toFixed(2)}&cu=INR`;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and Online Checkout"
    >
      <div className="w-full max-w-xl bg-[#FAF9F6] h-full border-l border-[#E5E1D8] shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-[#E5E1D8] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[#141413]">
              {step === 'bag'
                ? `Your Studio Bag (${cart.reduce((s, i) => s + i.quantity, 0)})`
                : pendingUpi
                  ? `Waiting for ${getUpiAppLabel(pendingUpi.method)} Settlement`
                  : 'Secure Online Checkout'}
            </h2>
            <p className="text-xs text-[#5C5953] mt-0.5">
              Online digital payments in INR only · Cash on Delivery is unavailable
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag drawer"
            className="w-9 h-9 rounded-full border border-[#E5E1D8] bg-white flex items-center justify-center text-[#141413] hover:bg-[#F3F1EC] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {resolvedItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <p className="text-base font-medium text-[#141413]">Your bag is currently empty.</p>
              <p className="text-sm text-[#5C5953] mt-1 max-w-xs">
                Choose any handmade item, facewash, LED light, or accessory to customize your build.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 px-5 py-2.5 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-sm font-medium hover:bg-[#173D2E] cursor-pointer"
              >
                Browse Collection
              </button>
            </div>
          ) : step === 'bag' ? (
            <div className="space-y-4">
              {resolvedItems.map(
                ({ item, product, finish, originalUnitPrice, unitPrice, lineTotal, originalLineTotal }) => (
                  <div
                    key={item.id}
                    className="flex gap-4 p-4 rounded-xl bg-white border border-[#E5E1D8]"
                  >
                    <div className="w-24 h-20 rounded-lg overflow-hidden shrink-0 border border-[#E5E1D8]">
                      <ProductVisual
                        product={product}
                        finishHex={finish.swatchHex}
                        engraving={item.engraving}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#141413] truncate">
                          {product.name}
                        </h3>
                        <div className="flex items-baseline gap-1.5 shrink-0">
                          <span className="text-xs font-mono tabular-nums text-[#5C5953] line-through">
                            {formatINR(originalLineTotal)}
                          </span>
                          <span className="text-sm font-mono font-medium tabular-nums text-[#1E4D3B]">
                            {formatINR(lineTotal)}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-[#5C5953] mt-1">
                        {finish.name} · {item.deviceOption}
                      </p>
                      {(item.engraving || item.giftWrap) && (
                        <p className="text-xs text-[#1E4D3B] mt-0.5 font-mono">
                          {item.engraving ? `Stamp: ${item.engraving}` : ''}
                          {item.engraving && item.giftWrap ? ' · ' : ''}
                          {item.giftWrap ? 'Linen Gift Box' : ''}
                        </p>
                      )}

                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-[#E5E1D8] rounded-md">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.id, -1)}
                            aria-label="Decrease quantity"
                            className="p-1.5 text-[#5C5953] hover:text-[#141413] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-mono tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.id, 1)}
                            aria-label="Increase quantity"
                            className="p-1.5 text-[#5C5953] hover:text-[#141413] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-xs text-[#5C5953] font-mono tabular-nums">
                          {formatINR(unitPrice)} each (was {formatINR(originalUnitPrice)})
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          className="text-xs text-[#5C5953] hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>
          ) : pendingUpi ? (
            <div className="space-y-5">
              <div className="p-5 rounded-xl bg-white border border-[#E5E1D8] space-y-4">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#1E4D3B] font-semibold">
                    Auto-Confirmation Active · Ref {pendingUpi.intentId.slice(-8).toUpperCase()}
                  </p>
                  <h3 className="text-lg font-semibold text-[#141413] mt-1">
                    Pay {formatINR(pendingUpi.total)} to {merchantUpiId}
                  </h3>
                  <p className="text-xs text-[#5C5953] mt-1">
                    {getUpiAppLabel(pendingUpi.method)} was launched for direct payment. Once payment is received or you paste your 12-digit UTR number below, your order confirms automatically.
                  </p>
                </div>

                {/* Auto-Confirm via 12-Digit UTR Number */}
                <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="utr-input" className="text-xs font-semibold text-[#141413]">
                      Enter 12-Digit UTR / UPI Ref Number (Auto-Confirms)
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-[#5C5953]">
                      {utrInput.length}/12
                    </span>
                  </div>
                  <input
                    id="utr-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={22}
                    value={utrInput}
                    onChange={(e) => handleUtrChange(e.target.value)}
                    placeholder="Paste 12-digit UTR e.g. 432918472910"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E1D8] bg-white text-sm font-mono uppercase tracking-wider focus:outline-none focus:border-[#1E4D3B]"
                  />
                  <p className="text-[11px] text-[#5C5953]">
                    As soon as all 12 digits of your UTR are entered—or when our server receives settlement—your order moves immediately into live tracking.
                  </p>
                </div>

                {/* QR + Switch / Open App Buttons */}
                <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8]">
                  {pendingUpi.qrDataUrl ? (
                    <img
                      src={pendingUpi.qrDataUrl}
                      alt={`UPI QR code to pay ${formatINR(pendingUpi.total)} to ${merchantUpiId}`}
                      className="w-40 h-40 rounded-lg border border-[#E5E1D8] bg-white p-2 shrink-0"
                    />
                  ) : (
                    <div className="w-40 h-40 rounded-lg border border-[#E5E1D8] bg-white flex items-center justify-center text-xs text-[#5C5953] shrink-0">
                      Generating QR...
                    </div>
                  )}

                  <div className="space-y-2.5 text-xs w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[#141413]">
                        {merchantUpiId}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(merchantUpiId);
                          setCopiedUpi(true);
                          window.setTimeout(() => setCopiedUpi(false), 2000);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E5E1D8] bg-white text-[11px] font-mono text-[#1E4D3B] hover:bg-[#F3F1EC] cursor-pointer"
                      >
                        {copiedUpi ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={buildAppSpecificDeepLink(
                          'phonepe',
                          merchantUpiId,
                          pendingUpi.intentId,
                          pendingUpi.total
                        )}
                        className="px-3 py-2 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#173D2E]"
                      >
                        <span>PhonePe</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href={buildAppSpecificDeepLink(
                          'google_pay',
                          merchantUpiId,
                          pendingUpi.intentId,
                          pendingUpi.total
                        )}
                        className="px-3 py-2 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#173D2E]"
                      >
                        <span>Google Pay</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href={buildAppSpecificDeepLink(
                          'paytm',
                          merchantUpiId,
                          pendingUpi.intentId,
                          pendingUpi.total
                        )}
                        className="px-3 py-2 rounded-lg border border-[#E5E1D8] bg-white text-[#141413] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#F3F1EC]"
                      >
                        <span>Paytm</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href={pendingUpi.universalUpiLink}
                        className="px-3 py-2 rounded-lg border border-[#E5E1D8] bg-white text-[#141413] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#F3F1EC]"
                      >
                        <span>Other UPI</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {error}
                </div>
              )}
            </div>
          ) : (
            <form id="online-checkout-form" onSubmit={handlePayOnline} className="space-y-6">
              {/* Auth Gate if Guest */}
              {!user && (
                <div className="p-4 rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] space-y-3">
                  <p className="text-sm font-medium text-[#141413]">
                    Sign in to link your order & real-time tracking
                  </p>
                  <p className="text-xs text-[#5C5953]">
                    Your custom build stays in your bag. Sign in with your customer profile or use the instant demo account.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={onDemoLogin}
                      className="px-4 py-2 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-xs font-medium hover:bg-[#173D2E] cursor-pointer"
                    >
                      Continue as Demo Customer (Maya Lin)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateDashboard();
                      }}
                      className="px-4 py-2 rounded-lg bg-white border border-[#E5E1D8] text-xs font-medium text-[#141413] hover:bg-[#FAF9F6] cursor-pointer"
                    >
                      Sign In / Register
                    </button>
                  </div>
                </div>
              )}

              {/* Shipping Address */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#141413]">1. Delivery Address</h3>
                  {user && user.addresses.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedAddressId(selectedAddressId === 'new' ? user.addresses[0]!.id : 'new')
                      }
                      className="text-xs font-medium text-[#1E4D3B] hover:underline cursor-pointer"
                    >
                      {selectedAddressId === 'new' ? 'Use Saved Address' : '+ Enter New Address'}
                    </button>
                  )}
                </div>

                {user && user.addresses.length > 0 && selectedAddressId !== 'new' ? (
                  <div className="grid grid-cols-1 gap-2">
                    {user.addresses.map((addr) => {
                      const active = addr.id === selectedAddressId;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => setSelectedAddressId(addr.id)}
                          className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#1E4D3B] bg-[#1E4D3B]/6'
                              : 'border-[#E5E1D8] bg-white hover:border-[#141413]/30'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-semibold text-[#141413]">
                            <span>
                              {addr.label} · {addr.fullName}
                            </span>
                            <span className="text-[#5C5953] font-normal">{addr.phone}</span>
                          </div>
                          <p className="text-xs text-[#5C5953] mt-1">
                            {addr.street}, {addr.city}, {addr.state} {addr.postalCode}, {addr.country}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-white border border-[#E5E1D8]">
                    <input
                      type="text"
                      required
                      placeholder="Full Name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm focus:outline-none focus:border-[#1E4D3B]"
                    />
                    <input
                      type="tel"
                      required
                      placeholder="Mobile Number (+91)"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm focus:outline-none focus:border-[#1E4D3B]"
                    />
                    <input
                      type="text"
                      required
                      placeholder="House No, Street & Landmark"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm focus:outline-none focus:border-[#1E4D3B]"
                    />
                    <input
                      type="text"
                      required
                      placeholder="City"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm focus:outline-none focus:border-[#1E4D3B]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="State"
                        value={stateCode}
                        onChange={(e) => setStateCode(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm focus:outline-none focus:border-[#1E4D3B]"
                      />
                      <input
                        type="text"
                        required
                        placeholder="PIN Code"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm focus:outline-none focus:border-[#1E4D3B]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Online-Only Payment Selection */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#141413]">
                    2. Direct UPI & Online Payment
                  </h3>
                  <span className="text-xs font-medium text-[#1E4D3B] inline-flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" />
                    <span>No COD Available</span>
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-[#F3F1EC] border border-[#E5E1D8] text-xs text-[#5C5953] flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#1E4D3B] shrink-0 mt-0.5" />
                  <span>
                    Select any UPI app below or tap its launch button to open it directly for <span className="font-mono font-semibold text-[#141413]">{merchantUpiId}</span>. Once payment settles or your 12-digit UTR is entered, the order confirms automatically.
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'phonepe' as const, label: 'PhonePe', icon: Smartphone, isUpi: true },
                    { id: 'google_pay' as const, label: 'Google Pay', icon: Smartphone, isUpi: true },
                    { id: 'paytm' as const, label: 'Paytm', icon: Smartphone, isUpi: true },
                    { id: 'upi' as const, label: 'Any UPI App / QR', icon: QrCode, isUpi: true },
                    { id: 'card' as const, label: 'Credit / Debit Card', icon: CreditCard, isUpi: false },
                    { id: 'apple_pay' as const, label: 'Apple Pay', icon: Wallet, isUpi: false },
                    ...(paymentConfig?.stripeEnabled
                      ? [{ id: 'stripe_checkout' as const, label: 'Stripe Checkout', icon: Lock, isUpi: false }]
                      : []),
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(opt.id);
                          if (opt.isUpi && user && resolveShippingAddress()) {
                            void initiateAndOpenUpiApp(opt.id);
                          }
                        }}
                        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1E4D3B] bg-[#1E4D3B]/8 text-[#141413]'
                            : 'border-[#E5E1D8] bg-white text-[#5C5953] hover:border-[#141413]/30'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Icon className="w-4 h-4 text-[#1E4D3B] shrink-0" />
                          <span className="truncate">{opt.label}</span>
                        </span>
                        {opt.isUpi && (
                          <ExternalLink className="w-3 h-3 text-[#1E4D3B] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === 'card' && (
                  <div className="p-4 rounded-xl bg-white border border-[#E5E1D8] space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5C5953] mb-1">
                        Cardholder Name
                      </label>
                      <input
                        type="text"
                        required
                        value={cardholderName}
                        onChange={(e) => setCardholderName(e.target.value)}
                        placeholder="Name on card"
                        className="w-full px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm focus:outline-none focus:border-[#1E4D3B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5C5953] mb-1">
                        Card Number (Luhn-Verified)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={cardNumber}
                        onChange={(e) => setCardNumber(formatCardDisplay(e.target.value))}
                        placeholder="4532 0123 4567 8901"
                        className="w-full px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm font-mono tabular-nums focus:outline-none focus:border-[#1E4D3B]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#5C5953] mb-1">
                          Expiry (MM/YY)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          value={expiry}
                          onChange={(e) => setExpiry(formatExpiryDisplay(e.target.value))}
                          placeholder="09/28"
                          className="w-full px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm font-mono tabular-nums focus:outline-none focus:border-[#1E4D3B]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#5C5953] mb-1">
                          Security Code (CVC)
                        </label>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          required
                          value={cvc}
                          onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="424"
                          className="w-full px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm font-mono tabular-nums focus:outline-none focus:border-[#1E4D3B]"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-[#5C5953] cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={saveCard}
                        onChange={(e) => setSaveCard(e.target.checked)}
                        className="rounded border-[#E5E1D8] accent-[#1E4D3B]"
                      />
                      <span>Save masked card label to customer profile</span>
                    </label>
                  </div>
                )}

                {isUpiAppMethod(paymentMethod) && (
                  <div className="p-4 rounded-xl bg-white border border-[#E5E1D8] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#141413]">
                        {getUpiAppLabel(paymentMethod)} Direct INR Settlement
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(merchantUpiId);
                          setCopiedUpi(true);
                          window.setTimeout(() => setCopiedUpi(false), 2000);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F3F1EC] border border-[#E5E1D8] text-[11px] font-mono text-[#1E4D3B] hover:bg-[#EAE6DC] cursor-pointer"
                        title="Copy merchant UPI ID"
                      >
                        <span>{merchantUpiId}</span>
                        {copiedUpi ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>

                    <div className="flex p-1 bg-[#F3F1EC] rounded-lg gap-1">
                      <button
                        type="button"
                        onClick={() => setUpiMode('qr')}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          upiMode === 'qr' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#5C5953]'
                        }`}
                      >
                        Open App / Scan QR
                      </button>
                      <button
                        type="button"
                        onClick={() => setUpiMode('vpa')}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          upiMode === 'vpa' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#5C5953]'
                        }`}
                      >
                        Enter UPI ID
                      </button>
                      <button
                        type="button"
                        onClick={() => setUpiMode('mobile')}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          upiMode === 'mobile' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#5C5953]'
                        }`}
                      >
                        Mobile Number
                      </button>
                    </div>

                    {upiMode === 'vpa' && (
                      <div className="space-y-2.5">
                        <label className="block text-xs font-medium text-[#5C5953]">
                          {paymentMethod === 'paytm'
                            ? 'Paytm UPI ID (e.g. name@paytm)'
                            : paymentMethod === 'phonepe'
                              ? 'PhonePe UPI ID (e.g. name@ybl or name@ibl)'
                              : paymentMethod === 'google_pay'
                                ? 'Google Pay UPI ID (e.g. name@okicici or name@okaxis)'
                                : 'UPI Virtual Payment Address (e.g. name@okaxis)'}
                        </label>
                        <input
                          type="text"
                          required
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder={
                            paymentMethod === 'paytm'
                              ? 'mayalin@paytm'
                              : paymentMethod === 'phonepe'
                                ? 'mayalin@ybl'
                                : 'mayalin@okicici'
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm font-mono focus:outline-none focus:border-[#1E4D3B]"
                        />
                        <label className="flex items-center gap-2 text-xs text-[#5C5953] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={saveUpi}
                            onChange={(e) => setSaveUpi(e.target.checked)}
                            className="rounded border-[#E5E1D8] accent-[#1E4D3B]"
                          />
                          <span>Save UPI ID to customer profile</span>
                        </label>
                      </div>
                    )}

                    {upiMode === 'mobile' && (
                      <div className="space-y-2">
                        <label className="block text-xs font-medium text-[#5C5953]">
                          10-Digit {getUpiAppLabel(paymentMethod)}-Linked Mobile Number
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          required
                          maxLength={10}
                          value={upiMobile}
                          onChange={(e) => setUpiMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="9876543210"
                          className="w-full px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm font-mono tabular-nums focus:outline-none focus:border-[#1E4D3B]"
                        />
                      </div>
                    )}

                    {upiMode === 'qr' && (
                      <div className="flex items-center gap-4 p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E1D8]">
                        {previewQrUrl ? (
                          <img
                            src={previewQrUrl}
                            alt={`Scannable UPI QR for ${merchantUpiId}`}
                            className="w-24 h-24 shrink-0 bg-white p-1.5 rounded border border-[#E5E1D8]"
                          />
                        ) : (
                          <div className="w-24 h-24 shrink-0 bg-white rounded border border-[#E5E1D8] flex items-center justify-center text-[11px] text-[#5C5953]">
                            QR Preview
                          </div>
                        )}
                        <div className="space-y-2 text-xs">
                          <p className="font-semibold text-[#141413]">
                            Direct transfer to {merchantUpiId}
                          </p>
                          <p className="text-[#5C5953]">
                            Amount locked at{' '}
                            <span className="font-mono font-semibold text-[#1E4D3B]">
                              {formatINR(total)}
                            </span>{' '}
                            in INR.
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => void initiateAndOpenUpiApp(paymentMethod)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#1E4D3B] text-[#FAF9F6] font-medium hover:bg-[#173D2E] cursor-pointer"
                            >
                              <span>Open {getUpiAppLabel(paymentMethod)} Now</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                            <a
                              href={directQrPreviewHref}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E1D8] bg-white text-[#141413] font-medium hover:bg-[#F3F1EC]"
                            >
                              <span>Quick URI</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {paymentMethod === 'apple_pay' && (
                  <div className="p-4 rounded-xl bg-white border border-[#E5E1D8] text-xs text-[#5C5953]">
                    Instant tokenized authorization via{' '}
                    <span className="font-semibold text-[#141413]">Apple Pay</span>. Confirming order generates an encrypted digital payment receipt immediately.
                  </div>
                )}

                {paymentMethod === 'stripe_checkout' && (
                  <div className="p-4 rounded-xl bg-white border border-[#E5E1D8] text-xs text-[#5C5953]">
                    You will be redirected to hosted Stripe Checkout in INR to complete your online payment securely, then returned directly to your real-time order tracker.
                  </div>
                )}
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {error}
                </div>
              )}
            </form>
          )}
        </div>

        {/* Drawer Footer */}
        {resolvedItems.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E5E1D8] bg-white space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#5C5953]">
                <span>Original Retail Value</span>
                <span className="font-mono tabular-nums line-through">
                  {formatINR(originalSubtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#1E4D3B] font-medium">
                <span>Workshop Offer Savings</span>
                <span className="font-mono tabular-nums">−{formatINR(offerSavings)}</span>
              </div>
              <div className="flex justify-between text-[#5C5953]">
                <span>Subtotal (Offer Price)</span>
                <span className="font-mono tabular-nums">{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#5C5953]">
                <span>Insured Express Shipping</span>
                <span className="font-mono tabular-nums text-[#1E4D3B] font-medium">Free</span>
              </div>
              <div className="flex justify-between text-[#5C5953]">
                <span>Estimated GST {tax > 0 ? '(8%)' : ''}</span>
                <span className="font-mono tabular-nums">
                  {tax > 0 ? formatINR(tax) : 'Included'}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-[#141413] pt-2 border-t border-[#E5E1D8]">
                <span>Total (Online Payment Only)</span>
                <span className="font-mono tabular-nums text-base">{formatINR(total)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-sm font-medium hover:bg-[#173D2E] transition-colors cursor-pointer"
              >
                Proceed to Online Checkout
              </button>
            ) : pendingUpi ? (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPendingUpi(null);
                    setUtrInput('');
                    autoConfirmTriggeredRef.current = null;
                    setError(null);
                  }}
                  className="px-4 py-3 rounded-lg border border-[#E5E1D8] text-xs font-medium text-[#141413] hover:bg-[#F3F1EC] cursor-pointer"
                >
                  Change Method
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmPendingUpi()}
                  className="flex-1 py-3 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-sm font-medium hover:bg-[#173D2E] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submitting
                    ? 'Verifying & Confirming Order...'
                    : utrInput.length >= 10
                      ? 'Confirm Order with UTR'
                      : 'I Completed Payment — Confirm Order'}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="px-4 py-3 rounded-lg border border-[#E5E1D8] text-xs font-medium text-[#141413] hover:bg-[#F3F1EC] cursor-pointer"
                >
                  Back to Bag
                </button>
                <button
                  type="submit"
                  form="online-checkout-form"
                  disabled={submitting}
                  className="flex-1 py-3 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-sm font-medium hover:bg-[#173D2E] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submitting
                    ? 'Opening Payment...'
                    : isUpiAppMethod(paymentMethod)
                      ? `Pay ${formatINR(total)} & Open ${getUpiAppLabel(paymentMethod)}`
                      : `Pay ${formatINR(total)} Online Now`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
