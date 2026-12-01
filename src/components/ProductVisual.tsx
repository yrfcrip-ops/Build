import { useState } from 'react';
import type { Product } from '../../shared/types';

interface ProductVisualProps {
  product: Pick<Product, 'name' | 'imageUrl' | 'svgVariant'>;
  finishHex?: string;
  engraving?: string;
  className?: string;
}

export function ProductVisual({
  product,
  finishHex = '#1E4D3B',
  engraving,
  className = '',
}: ProductVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (product.svgVariant === 'airbuds-shell') {
    return (
      <div
        className={`relative w-full h-full flex items-center justify-center bg-[#EFECE5] overflow-hidden ${className}`}
      >
        <svg
          viewBox="0 0 400 300"
          className="w-4/5 h-4/5 drop-shadow-sm"
          role="img"
          aria-label={product.name}
        >
          <defs>
            <linearGradient id="shellGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={finishHex} />
              <stop offset="100%" stopColor="#141413" stopOpacity="0.88" />
            </linearGradient>
          </defs>
          {/* Brass carabiner ring */}
          <circle cx="295" cy="96" r="22" fill="none" stroke="#B6924E" strokeWidth="6" />
          <rect x="256" y="88" width="22" height="16" rx="4" fill="#B6924E" />
          {/* Hand-molded leather shell body */}
          <rect x="115" y="64" width="146" height="172" rx="42" fill="url(#shellGrad)" />
          {/* Saddle stitching border */}
          <rect
            x="124"
            y="73"
            width="128"
            height="154"
            rx="34"
            fill="none"
            stroke="#E7DEC8"
            strokeWidth="2"
            strokeDasharray="6 5"
          />
          {/* Hinge seam */}
          <line x1="115" y1="126" x2="261" y2="126" stroke="#0F0F0E" strokeWidth="2.5" strokeOpacity="0.45" />
          {/* LED pin aperture */}
          <circle cx="188" cy="148" r="4" fill="#E7DEC8" />
          {/* Engraved monogram plate */}
          {engraving ? (
            <text
              x="188"
              y="196"
              textAnchor="middle"
              fill="#D4B475"
              fontSize="16"
              fontWeight="600"
              letterSpacing="3"
              fontFamily="JetBrains Mono, monospace"
            >
              {engraving}
            </text>
          ) : (
            <text
              x="188"
              y="196"
              textAnchor="middle"
              fill="#E7DEC8"
              fillOpacity="0.55"
              fontSize="11"
              letterSpacing="2"
              fontFamily="DM Sans, sans-serif"
            >
              KANSO
            </text>
          )}
        </svg>
        {engraving && (
          <div className="absolute bottom-3 left-3 bg-[#141413]/85 text-[#FAF9F6] px-2.5 py-1 rounded text-[11px] font-mono tracking-wider">
            Stamp: {engraving}
          </div>
        )}
      </div>
    );
  }

  if (product.svgVariant === 'cork-sleeve') {
    return (
      <div
        className={`relative w-full h-full flex items-center justify-center bg-[#EFECE5] overflow-hidden ${className}`}
      >
        <svg
          viewBox="0 0 400 300"
          className="w-4/5 h-4/5 drop-shadow-sm"
          role="img"
          aria-label={product.name}
        >
          {/* Merino felt inner layer */}
          <rect x="64" y="68" width="272" height="170" rx="14" fill="#363532" />
          {/* Portuguese cork outer wrap */}
          <rect x="70" y="76" width="260" height="162" rx="10" fill={finishHex} />
          {/* Natural cork grain flecks */}
          <circle cx="110" cy="112" r="2" fill="#E7DEC8" fillOpacity="0.35" />
          <circle cx="242" cy="188" r="2.5" fill="#E7DEC8" fillOpacity="0.3" />
          <circle cx="288" cy="128" r="1.8" fill="#141413" fillOpacity="0.22" />
          <circle cx="145" cy="196" r="2.2" fill="#141413" fillOpacity="0.2" />
          {/* Angled envelope flap */}
          <path d="M70 76 H330 L200 156 Z" fill="#141413" fillOpacity="0.16" />
          {/* Leather utility pocket + brass rivet */}
          <rect x="218" y="162" width="92" height="58" rx="6" fill="#593B28" />
          <circle cx="200" cy="154" r="7" fill="#C4A05A" />
          {engraving && (
            <text
              x="264"
              y="196"
              textAnchor="middle"
              fill="#E7DEC8"
              fontSize="13"
              fontWeight="600"
              letterSpacing="2"
              fontFamily="JetBrains Mono, monospace"
            >
              {engraving}
            </text>
          )}
        </svg>
        {engraving && (
          <div className="absolute bottom-3 left-3 bg-[#141413]/85 text-[#FAF9F6] px-2.5 py-1 rounded text-[11px] font-mono tracking-wider">
            Stamp: {engraving}
          </div>
        )}
      </div>
    );
  }

  if (product.imageUrl && !imgFailed) {
    return (
      <div className={`relative w-full h-full bg-[#F3F1EC] overflow-hidden ${className}`}>
        <img
          src={product.imageUrl}
          alt={product.name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
        {engraving && (
          <div className="absolute bottom-3 left-3 bg-[#141413]/85 backdrop-blur-sm text-[#FAF9F6] px-3 py-1 rounded text-xs font-mono tracking-widest border border-white/15">
            Foil Stamp: {engraving}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center bg-[#EFECE5] text-[#5C5953] p-6 text-center ${className}`}
    >
      <div
        className="w-14 h-14 rounded-full border border-[#D7D1C5] flex items-center justify-center mb-3"
        style={{ backgroundColor: finishHex }}
      >
        <span className="text-xs font-mono text-[#FAF9F6]">KA</span>
      </div>
      <p className="text-sm font-medium text-[#141413]">{product.name}</p>
    </div>
  );
}
