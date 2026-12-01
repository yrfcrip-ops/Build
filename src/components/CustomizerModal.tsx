import { useEffect, useState } from 'react';
import { Bookmark, Check, ShieldCheck, X } from 'lucide-react';
import {
  computeBuildOriginalUnitPrice,
  computeBuildUnitPrice,
  computeOfferPrice,
  formatINR,
  getProductOfferRate,
} from '../../shared/catalog';
import type { CustomBuildConfig, Product } from '../../shared/types';
import { ProductVisual } from './ProductVisual';

interface CustomizerModalProps {
  product: Product | null;
  defaultMonogram?: string;
  flashActive?: boolean;
  onClose: () => void;
  onAddToBag: (config: CustomBuildConfig, quantity: number) => void;
  onDirectBuy: (config: CustomBuildConfig, quantity: number) => void;
  onSaveBuild: (config: CustomBuildConfig) => Promise<void>;
}

export function CustomizerModal({
  product,
  defaultMonogram = '',
  flashActive = true,
  onClose,
  onAddToBag,
  onDirectBuy,
  onSaveBuild,
}: CustomizerModalProps) {
  const [finishId, setFinishId] = useState('');
  const [deviceOption, setDeviceOption] = useState('');
  const [engraving, setEngraving] = useState('');
  const [giftWrap, setGiftWrap] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!product) return;
    setFinishId(product.finishes[0]?.id ?? '');
    setDeviceOption(product.deviceOptions[0] ?? '');
    setEngraving(defaultMonogram.slice(0, 8));
    setGiftWrap(false);
    setQuantity(1);
    setSavedNotice(false);
  }, [product, defaultMonogram]);

  if (!product) return null;

  const selectedFinish = product.finishes.find((f) => f.id === finishId) ?? product.finishes[0]!;
  const activeOfferRate = getProductOfferRate(product, flashActive);
  const offerPercentLabel = Math.round(activeOfferRate * 100);
  const originalUnitPrice = computeBuildOriginalUnitPrice(
    product,
    selectedFinish.id,
    engraving,
    giftWrap
  );
  const unitPrice = computeBuildUnitPrice(
    product,
    selectedFinish.id,
    engraving,
    giftWrap,
    flashActive
  );
  const totalPrice = Number((unitPrice * quantity).toFixed(2));

  const currentConfig: CustomBuildConfig = {
    productId: product.id,
    finishId: selectedFinish.id,
    deviceOption: deviceOption || product.deviceOptions[0] || '',
    engraving: engraving.trim().toUpperCase(),
    giftWrap,
  };

  async function handleSave() {
    setSaving(true);
    try {
      await onSaveBuild(currentConfig);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/55 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Customize ${product.name}`}
    >
      <div className="relative w-full max-w-5xl bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product studio"
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-[#FAF9F6]/90 border border-[#E5E1D8] flex items-center justify-center text-[#141413] hover:bg-[#F3F1EC] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left: Visual Studio Preview */}
        <div className="lg:col-span-6 bg-[#F3F1EC] flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#E5E1D8]">
          <div className="aspect-[4/3] w-full">
            <ProductVisual
              product={product}
              finishHex={selectedFinish.swatchHex}
              engraving={currentConfig.engraving}
            />
          </div>

          <div className="p-6 space-y-3 border-t border-[#E5E1D8]">
            <p className="text-xs uppercase tracking-wider text-[#5C5953] font-medium">
              Craft Specifications
            </p>
            <ul className="space-y-2 text-sm text-[#141413]">
              {product.craftSpecs.map((spec) => (
                <li key={spec} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#1E4D3B] shrink-0 mt-0.5" />
                  <span>{spec}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right: Contiguous Purchase & Customization Module */}
        <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#5C5953] uppercase tracking-wider mb-1.5">
                <span>{product.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{product.availability}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#1E4D3B] font-semibold">
                  {flashActive && typeof product.fixedFlashPrice === 'number'
                    ? `${formatINR(product.fixedFlashPrice)} Deal (10m Flash)`
                    : `${offerPercentLabel}% Off ${flashActive && product.flashOfferRate ? '(10m Flash)' : 'Offer'}`}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#141413]">
                  {product.name}
                </h2>
                <div className="flex items-baseline gap-2 shrink-0">
                  <span className="text-sm font-mono tabular-nums text-[#5C5953] line-through">
                    {formatINR(originalUnitPrice)}
                  </span>
                  <span className="text-xl font-mono font-semibold tabular-nums text-[#1E4D3B]">
                    {formatINR(unitPrice)}
                  </span>
                </div>
              </div>
              <p className="text-sm text-[#5C5953] mt-2 leading-relaxed">
                {product.description}
              </p>
            </div>

            {/* Material & Finish */}
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-[#141413]">Material & Finish</span>
                <span className="text-[#5C5953]">{selectedFinish.name}</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {product.finishes.map((finish) => {
                  const active = finish.id === selectedFinish.id;
                  return (
                    <button
                      key={finish.id}
                      type="button"
                      onClick={() => setFinishId(finish.id)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1E4D3B] bg-[#1E4D3B]/8 text-[#141413]'
                          : 'border-[#E5E1D8] bg-white text-[#5C5953] hover:border-[#141413]/35'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: finish.swatchHex }}
                      />
                      <span>{finish.name}</span>
                      {finish.priceDelta > 0 && (
                        <span className="font-mono text-[11px] text-[#5C5953]">
                          +{formatINR(computeOfferPrice(finish.priceDelta, activeOfferRate))}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Device Fit */}
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-2">
                Device Compatibility & Edition
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {product.deviceOptions.map((opt) => {
                  const active = opt === deviceOption;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setDeviceOption(opt)}
                      className={`px-3 py-2.5 rounded-lg border text-xs text-left font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1E4D3B] bg-[#1E4D3B]/8 text-[#141413]'
                          : 'border-[#E5E1D8] bg-white text-[#5C5953] hover:border-[#141413]/35'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Monogram / Brass Engraving */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="monogram-input" className="font-medium text-[#141413]">
                    Custom Monogram (+{formatINR(computeOfferPrice(product.engravingFee, activeOfferRate))})
                  </label>
                  <span className="text-[#5C5953] font-mono tabular-nums">
                    {engraving.length}/8
                  </span>
                </div>
                <input
                  id="monogram-input"
                  type="text"
                  maxLength={8}
                  value={engraving}
                  onChange={(e) =>
                    setEngraving(e.target.value.toUpperCase().replace(/[^A-Z0-9.\-& ]/g, ''))
                  }
                  placeholder="e.g. M.L."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E1D8] bg-white text-sm font-mono uppercase tracking-wider text-[#141413] placeholder:text-[#9A958C] focus:outline-none focus:border-[#1E4D3B]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[#141413] mb-1.5">
                  Presentation Box
                </span>
                <button
                  type="button"
                  onClick={() => setGiftWrap((v) => !v)}
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                    giftWrap
                      ? 'border-[#1E4D3B] bg-[#1E4D3B]/8 text-[#141413]'
                      : 'border-[#E5E1D8] bg-white text-[#5C5953]'
                  }`}
                >
                  <span>Linen Gift Box (+{formatINR(computeOfferPrice(product.giftWrapFee, activeOfferRate))})</span>
                  <span className="font-mono">{giftWrap ? 'Added' : 'Optional'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Purchase CTA Footer */}
          <div className="pt-4 border-t border-[#E5E1D8] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center border border-[#E5E1D8] rounded-lg bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-2 text-sm font-medium text-[#141413] hover:bg-[#F3F1EC] cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="px-3 py-2 text-sm font-mono tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  className="px-3 py-2 text-sm font-medium text-[#141413] hover:bg-[#F3F1EC] cursor-pointer"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-3.5 py-2.5 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#141413] hover:bg-[#F3F1EC] transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{savedNotice ? 'Saved' : saving ? 'Saving...' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onAddToBag(currentConfig, quantity);
                  onClose();
                }}
                className="px-4 py-2.5 rounded-lg border border-[#1E4D3B] bg-white text-[#1E4D3B] text-xs font-medium hover:bg-[#F3F1EC] transition-colors whitespace-nowrap cursor-pointer"
              >
                Add to Bag
              </button>

              <button
                type="button"
                onClick={() => {
                  onDirectBuy(currentConfig, quantity);
                  onClose();
                }}
                className="flex-1 px-5 py-2.5 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-sm font-medium hover:bg-[#173D2E] transition-colors whitespace-nowrap cursor-pointer"
              >
                Buy Now · {formatINR(totalPrice)}
              </button>
            </div>

            <p className="flex items-center gap-1.5 text-xs text-[#5C5953]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#1E4D3B] shrink-0" />
              <span>Verified online digital payment required at checkout. Cash on Delivery unavailable.</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
