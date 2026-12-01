import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Hammer,
  PackageCheck,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type { Order, OrderStage, OrderTimelineEvent, UserProfile } from '../../shared/types';
import { api } from '../lib/api';

interface TrackedOrderViewModel {
  id: string;
  orderNumber: string;
  stage: OrderStage;
  paymentStatus: 'pending' | 'paid';
  paymentBrandLabel: string;
  codAllowed: false;
  transactionId: string;
  artisanName: string;
  carrierName: string;
  trackingCode: string;
  estimatedDelivery: string;
  timeline: OrderTimelineEvent[];
  items: {
    productName: string;
    categoryLabel: string;
    finishName: string;
    finishHex: string;
    deviceOption: string;
    engraving: string;
    quantity: number;
  }[];
  cityRegion: string;
  createdAt: string;
  updatedAt: string;
}

interface OrderTrackingViewProps {
  user: UserProfile | null;
  orders: Order[];
  initialOrderNumber?: string;
  onOrderAdvanced: (updated: Order) => void;
}

const STAGE_ICONS: Record<OrderStage, typeof ShieldCheck> = {
  payment_verified: ShieldCheck,
  artisan_crafting: Hammer,
  quality_inspection: CheckCircle2,
  shipped: Truck,
  delivered: PackageCheck,
};

export function OrderTrackingView({
  user,
  orders,
  initialOrderNumber = 'KNS-2026-4812',
  onOrderAdvanced,
}: OrderTrackingViewProps) {
  const [query, setQuery] = useState(initialOrderNumber);
  const [tracked, setTracked] = useState<TrackedOrderViewModel | null>(null);
  const [loading, setLoading] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streamConnected, setStreamConnected] = useState(false);

  useEffect(() => {
    if (initialOrderNumber) {
      setQuery(initialOrderNumber);
      void loadOrder(initialOrderNumber);
    }
  }, [initialOrderNumber]);

  async function loadOrder(orderNumber: string) {
    const cleaned = orderNumber.trim().toUpperCase();
    if (!cleaned) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.trackPublicOrder(cleaned);
      setTracked(res.order as unknown as TrackedOrderViewModel);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order not found.');
      setTracked(null);
    } finally {
      setLoading(false);
    }
  }

  // Real-time SSE connection for active tracked order
  useEffect(() => {
    if (!tracked?.orderNumber) return;
    const url = `/api/track/${encodeURIComponent(tracked.orderNumber)}/stream`;
    const es = new EventSource(url);

    es.onopen = () => setStreamConnected(true);
    es.addEventListener('order_update', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data) as TrackedOrderViewModel;
        setTracked(data);
      } catch {
        // ignore parse errors
      }
    });
    es.onerror = () => {
      setStreamConnected(false);
    };

    return () => {
      es.close();
      setStreamConnected(false);
    };
  }, [tracked?.orderNumber]);

  const ownedOrder = tracked && user ? orders.find((o) => o.orderNumber === tracked.orderNumber) : null;

  async function handleAdvanceStage() {
    if (!ownedOrder) return;
    setAdvancing(true);
    try {
      const res = await api.advanceOrderStage(ownedOrder.id);
      onOrderAdvanced(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not advance stage.');
    } finally {
      setAdvancing(false);
    }
  }

  const completedCount = tracked ? tracked.timeline.filter((t) => t.completed).length : 0;
  const progressPct = tracked ? Math.round((completedCount / tracked.timeline.length) * 100) : 0;

  return (
    <section className="max-w-[1320px] mx-auto px-6 py-12 space-y-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E5E1D8] pb-8">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-wider text-[#5C5953] mb-2">
            Live Workshop & Courier Telemetry
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#141413]">
            Real-Time Order Tracking
          </h1>
          <p className="text-sm sm:text-base text-[#5C5953] mt-2">
            Follow every handmade commission from online payment verification through bench crafting, acoustic and voltage QA, and insured express transit.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadOrder(query);
          }}
          className="flex items-center gap-2 w-full lg:w-auto"
        >
          <div className="relative flex-1 lg:w-72">
            <Search className="w-4 h-4 text-[#5C5953] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value.toUpperCase())}
              placeholder="Order ID (e.g. KNS-2026-4812)"
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#E5E1D8] bg-white text-sm font-mono uppercase text-[#141413] focus:outline-none focus:border-[#1E4D3B]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-sm font-medium hover:bg-[#173D2E] transition-colors whitespace-nowrap cursor-pointer"
          >
            {loading ? 'Locating...' : 'Track Order'}
          </button>
        </form>
      </div>

      {/* Quick Order Picker */}
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        <span className="text-[#5C5953] font-medium">Quick Select:</span>
        {(orders.length > 0
          ? orders.map((o) => o.orderNumber)
          : ['KNS-2026-4812', 'KNS-2026-4705']
        ).map((num) => (
          <button
            key={num}
            type="button"
            onClick={() => {
              setQuery(num);
              void loadOrder(num);
            }}
            className={`px-3 py-1.5 rounded-md font-mono border transition-colors cursor-pointer ${
              tracked?.orderNumber === num
                ? 'border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF9F6]'
                : 'border-[#E5E1D8] bg-white text-[#141413] hover:bg-[#F3F1EC]'
            }`}
          >
            {num}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {tracked && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: 5-Stage Real-Time Timeline */}
          <div className="lg:col-span-8 bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E1D8] pb-6">
              <div>
                <div className="flex items-center gap-3 text-xs text-[#5C5953]">
                  <span className="font-mono text-sm font-semibold text-[#141413]">
                    {tracked.orderNumber}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {streamConnected ? 'Live Stream Connected' : 'Synchronized'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Destination: {tracked.cityRegion}</span>
                </div>
                <h2 className="text-2xl font-semibold text-[#141413] mt-1">
                  {tracked.timeline.find((t) => t.stage === tracked.stage)?.title}
                </h2>
              </div>

              <div className="text-right">
                <span className="block text-xs text-[#5C5953]">Estimated Delivery</span>
                <span className="text-sm font-mono font-semibold text-[#141413] tabular-nums">
                  {new Date(tracked.estimatedDelivery).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#5C5953]">
                <span>Workshop & Transit Completion</span>
                <span className="font-mono tabular-nums font-medium text-[#141413]">
                  {completedCount} of {tracked.timeline.length} stages ({progressPct}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#F3F1EC] overflow-hidden">
                <div
                  className="h-full bg-[#1E4D3B] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Stage List */}
            <ol className="space-y-5">
              {tracked.timeline.map((ev, index) => {
                const Icon = STAGE_ICONS[ev.stage];
                const isCurrent = ev.stage === tracked.stage;
                return (
                  <li
                    key={ev.stage}
                    className={`flex gap-4 p-4 rounded-xl border transition-colors ${
                      isCurrent
                        ? 'border-[#1E4D3B] bg-[#1E4D3B]/5'
                        : ev.completed
                          ? 'border-[#E5E1D8] bg-[#FAF9F6]'
                          : 'border-[#E5E1D8]/70 bg-white opacity-65'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border ${
                        ev.completed
                          ? 'bg-[#1E4D3B] text-[#FAF9F6] border-[#1E4D3B]'
                          : 'bg-[#F3F1EC] text-[#5C5953] border-[#E5E1D8]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#141413]">
                          0{index + 1}. {ev.title}
                        </h3>
                        <span className="text-xs font-mono tabular-nums text-[#5C5953]">
                          {ev.timestamp
                            ? new Date(ev.timestamp).toLocaleString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Pending'}
                        </span>
                      </div>
                      <p className="text-xs text-[#5C5953] mt-1 leading-relaxed">{ev.detail}</p>
                      <p className="text-[11px] font-mono text-[#5C5953] mt-1.5">
                        Station: {ev.location}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>

            {ownedOrder && ownedOrder.stage !== 'delivered' && (
              <div className="pt-4 border-t border-[#E5E1D8] flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs text-[#5C5953] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#1E4D3B]" />
                  <span>
                    Test real-time SSE workshop updates by advancing this order to the next fulfillment milestone.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAdvanceStage}
                  disabled={advancing}
                  className="px-4 py-2 rounded-lg bg-[#141413] text-[#FAF9F6] text-xs font-medium hover:bg-[#2C2C2A] inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>{advancing ? 'Updating...' : 'Advance Workshop Stage'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Right: Payment Verification & Item Manifest */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-[#E5E1D8] rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-semibold text-[#141413]">
                Online Payment Verification
              </h3>
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5C5953]">Payment Status</dt>
                  <dd className="font-medium text-[#1E4D3B]">Settled Online (Verified)</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5C5953]">Method</dt>
                  <dd className="font-mono text-[#141413]">{tracked.paymentBrandLabel}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5C5953]">Transaction ID</dt>
                  <dd className="font-mono text-[#141413]">{tracked.transactionId}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5C5953]">Cash on Delivery</dt>
                  <dd className="font-medium text-[#141413]">Disabled (Digital Only)</dd>
                </div>
              </dl>
            </div>

            <div className="bg-white border border-[#E5E1D8] rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-semibold text-[#141413]">
                Workshop & Carrier Details
              </h3>
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5C5953]">Lead Artisan</dt>
                  <dd className="font-medium text-[#141413]">{tracked.artisanName}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5C5953]">Courier</dt>
                  <dd className="font-medium text-[#141413]">{tracked.carrierName}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5C5953]">Waybill</dt>
                  <dd className="font-mono text-[#141413]">{tracked.trackingCode}</dd>
                </div>
              </dl>
            </div>

            <div className="bg-white border border-[#E5E1D8] rounded-xl p-6 space-y-3">
              <h3 className="text-sm font-semibold text-[#141413]">Custom Commission Items</h3>
              <ul className="space-y-3">
                {tracked.items.map((item, idx) => (
                  <li
                    key={`${item.productName}-${idx}`}
                    className="pb-3 last:pb-0 border-b last:border-b-0 border-[#E5E1D8] text-xs"
                  >
                    <div className="flex justify-between font-medium text-[#141413]">
                      <span>
                        {item.quantity}x {item.productName}
                      </span>
                    </div>
                    <p className="text-[#5C5953] mt-0.5">
                      {item.finishName} · {item.deviceOption}
                    </p>
                    {item.engraving && (
                      <p className="font-mono text-[#1E4D3B] mt-0.5">
                        Engraving: {item.engraving}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
