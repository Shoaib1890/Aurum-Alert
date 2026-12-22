'use client';

import React, { useState } from 'react';
import { Scale, Sparkles, Receipt } from 'lucide-react';
import { BullionOverview, MetalType } from '@/types/bullion';
import { formatINR } from '@/lib/utils/formatters';

interface BullionCalculatorProps {
  overview: BullionOverview;
}

const PRESETS: Array<{ label: string; qty: number; unit: 'grams' | 'tola' | 'troy_oz' | 'kilo' }> = [
  { label: '1g', qty: 1, unit: 'grams' },
  { label: '5g', qty: 5, unit: 'grams' },
  { label: '10g', qty: 10, unit: 'grams' },
  { label: '1 Tola', qty: 1, unit: 'tola' },
  { label: '50g', qty: 50, unit: 'grams' },
  { label: '100g', qty: 100, unit: 'grams' },
  { label: '1 kg', qty: 1, unit: 'kilo' },
];

const MAKING_PRESETS = [
  { label: 'Coin (4%)', pct: 4 },
  { label: 'Chain (10%)', pct: 10 },
  { label: 'Ring / Bangle (14%)', pct: 14 },
  { label: 'Bridal (18%)', pct: 18 },
];

export function BullionCalculator({ overview }: BullionCalculatorProps) {
  const [selectedMetal, setSelectedMetal] = useState<MetalType>('gold_24k');
  const [quantity, setQuantity] = useState<number>(10);
  const [unit, setUnit] = useState<'grams' | 'tola' | 'troy_oz' | 'kilo'>('grams');

  // Tier 1.1: Spot Rate vs. India Retail Jewellery Bill Estimator
  const [pricingMode, setPricingMode] = useState<'spot' | 'retail'>('spot');
  const [makingChargesPct, setMakingChargesPct] = useState<number>(10);
  const [includeCustomsPremium, setIncludeCustomsPremium] = useState<boolean>(false);

  const getGrams = (): number => {
    switch (unit) {
      case 'tola':
        return quantity * 11.6638;
      case 'troy_oz':
        return quantity * 31.1035;
      case 'kilo':
        return quantity * 1000;
      case 'grams':
      default:
        return quantity;
    }
  };

  const grams = getGrams();

  const getPerGramPrice = (): number => {
    if (selectedMetal === 'gold_24k') {
      return (overview.rates.gold_24k.price ?? 107939) / 10;
    }
    if (selectedMetal === 'gold_22k') {
      return (overview.rates.gold_22k.price ?? 98944) / 10;
    }
    return (overview.rates.silver.price ?? 126783) / 1000;
  };

  const perGramPrice = getPerGramPrice();
  const baseSpotValue = grams * perGramPrice;

  const isIbjaBase = overview.pricingBasis?.basis === 'ibja_india';

  // India Retail Bill Math (never double-count customs when base is already official IBJA domestic!)
  const customsPremiumAmount =
    pricingMode === 'retail' && includeCustomsPremium && !isIbjaBase
      ? baseSpotValue * 0.06
      : 0;
  const domesticMetalValue = baseSpotValue + customsPremiumAmount;
  const makingChargesAmount =
    pricingMode === 'retail' ? domesticMetalValue * (makingChargesPct / 100) : 0;
  const subtotalBeforeGst = domesticMetalValue + makingChargesAmount;
  const gstAmount = pricingMode === 'retail' ? subtotalBeforeGst * 0.03 : 0;
  const finalTotal = Math.round(
    pricingMode === 'retail' ? subtotalBeforeGst + gstAmount : baseSpotValue
  );

  const sliderMax =
    unit === 'kilo' ? 10 : unit === 'troy_oz' ? 50 : unit === 'tola' ? 50 : 250;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
      {/* Left 7 Columns: Tactile Interactive Controls */}
      <div className="lg:col-span-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-jade-700 font-semibold">
              <span className="w-4 h-px bg-jade-600" />
              <span>Valuation Studio</span>
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-pine-950 tracking-tight mt-1">
              Physical Bullion &amp; Retail Estimator
            </h3>
          </div>

          {/* Metal Pills */}
          <div className="inline-flex items-center gap-1 bg-sage-200/75 p-1 rounded-full border border-sage-300/80 text-xs font-semibold self-start sm:self-auto">
            {([
              { id: 'gold_24k', label: '24K' },
              { id: 'gold_22k', label: '22K' },
              { id: 'silver', label: 'Silver' },
            ] as const).map((item) => (
              <button
                key={item.id}
                onClick={() => setSelectedMetal(item.id)}
                className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                  selectedMetal === item.id
                    ? 'bg-pine-900 text-sage-50 shadow-sm'
                    : 'text-pine-700 hover:text-pine-950'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mode Switcher: Raw Spot vs. India Retail Jewellery Bill */}
        <div className="inline-flex items-center gap-1 bg-sage-50/85 p-1 rounded-2xl border border-sage-300/80 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setPricingMode('spot')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl transition-all cursor-pointer ${
              pricingMode === 'spot'
                ? 'bg-pine-900 text-sage-50 shadow-xs'
                : 'text-pine-700 hover:text-pine-950'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Wholesale Spot</span>
          </button>
          <button
            type="button"
            onClick={() => setPricingMode('retail')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl transition-all cursor-pointer ${
              pricingMode === 'retail'
                ? 'bg-pine-900 text-gold-200 shadow-xs'
                : 'text-pine-700 hover:text-pine-950'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>India Retail Bill (+Making &amp; 3% GST)</span>
          </button>
        </div>

        {/* Quick-Preset Tactile Weight Chips */}
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((preset) => {
            const isActive = quantity === preset.qty && unit === preset.unit;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setQuantity(preset.qty);
                  setUnit(preset.unit);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-mono font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-pine-900 text-gold-200 shadow-sm'
                    : 'bg-sage-50/75 hover:bg-sage-50 text-pine-800 border border-sage-300/80'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Weight Slider + Inputs */}
        <div className="space-y-5 pt-1">
          <div>
            <div className="flex items-center justify-between text-xs font-mono text-pine-600 mb-2">
              <span>Slide to adjust weight</span>
              <span className="font-semibold text-pine-950">
                {quantity} {unit === 'troy_oz' ? 'oz' : unit}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max={sliderMax}
              step={unit === 'kilo' ? 0.5 : 1}
              value={Math.min(quantity, sliderMax)}
              onChange={(e) => setQuantity(parseFloat(e.target.value) || 0)}
              className="w-full h-2 rounded-full appearance-none cursor-pointer bg-sage-300 accent-pine-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-sage-50/75 border border-sage-300/80 px-4 py-3 focus-within:border-jade-600 transition-colors">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-pine-500">
                Custom Weight
              </label>
              <input
                type="number"
                min="0.1"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(0, parseFloat(e.target.value) || 0))}
                className="w-full bg-transparent text-pine-950 font-mono text-xl font-bold focus:outline-none mt-0.5 tabular-numbers"
                placeholder="10"
              />
            </div>

            <div className="rounded-2xl bg-sage-50/75 border border-sage-300/80 px-4 py-3 focus-within:border-jade-600 transition-colors">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-pine-500">
                Unit Standard
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as 'grams' | 'tola' | 'troy_oz' | 'kilo')}
                className="w-full bg-transparent text-pine-950 font-sans text-base font-semibold focus:outline-none mt-1 cursor-pointer"
              >
                <option value="grams" className="bg-sage-100">Grams (g)</option>
                <option value="tola" className="bg-sage-100">Tola (11.66g — India)</option>
                <option value="troy_oz" className="bg-sage-100">Troy Ounces (31.10g)</option>
                <option value="kilo" className="bg-sage-100">Kilograms (kg)</option>
              </select>
            </div>
          </div>

          {/* India Retail Jewellery Controls (visible in Retail Bill mode) */}
          {pricingMode === 'retail' && (
            <div className="rounded-2xl bg-sage-50/80 border border-sage-300/80 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-pine-950">
                  Jeweller Making Charges
                </span>
                <span className="text-xs font-mono font-bold text-jade-700">
                  {makingChargesPct}% (+{formatINR(Math.round(makingChargesAmount))})
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="25"
                step="1"
                value={makingChargesPct}
                onChange={(e) => setMakingChargesPct(parseInt(e.target.value, 10) || 0)}
                className="w-full h-2 rounded-full appearance-none cursor-pointer bg-sage-300 accent-pine-900"
              />

              <div className="flex flex-wrap gap-1.5">
                {MAKING_PRESETS.map((mp) => (
                  <button
                    key={mp.label}
                    type="button"
                    onClick={() => setMakingChargesPct(mp.pct)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-medium transition-all cursor-pointer ${
                      makingChargesPct === mp.pct
                        ? 'bg-pine-900 text-gold-200'
                        : 'bg-sage-200/75 text-pine-700 hover:bg-sage-200'
                    }`}
                  >
                    {mp.label}
                  </button>
                ))}
              </div>

              {isIbjaBase ? (
                <div className="pt-2 border-t border-sage-300/60 text-[11px] text-jade-700 font-medium">
                  ✓ Using Official <strong>IBJA India Benchmark</strong> — import duties &amp; domestic landing costs are already included (only making charges + 3% GST are added).
                </div>
              ) : (
                <label className="flex items-center justify-between gap-3 pt-2 border-t border-sage-300/60 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-pine-900">
                      Include Est. Domestic Landing / Customs Duty (~6%)
                    </div>
                    <div className="text-[11px] text-pine-600">
                      Approximates the spread between international COMEX spot and local India retail rates
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={includeCustomsPremium}
                    onChange={(e) => setIncludeCustomsPremium(e.target.checked)}
                    className="w-4 h-4 accent-pine-900 rounded cursor-pointer shrink-0"
                  />
                </label>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right 5 Columns: Sculpted Asymmetric Evergreen Jewel Readout */}
      <div className="lg:col-span-5">
        <div className="rounded-tl-[48px] rounded-br-[48px] rounded-tr-[18px] rounded-bl-[18px] bg-gradient-to-br from-[#142B23] via-[#10221C] to-[#0B1713] text-sage-50 p-7 sm:p-8 shadow-[0_30px_65px_-22px_rgba(12,26,21,0.52)] border border-sage-300/20 relative overflow-hidden">
          <div className="absolute -top-14 -right-14 w-48 h-48 rounded-full bg-gold-300/15 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-10 w-40 h-40 rounded-full bg-jade-400/15 blur-2xl pointer-events-none" />

          <div className="relative z-10 space-y-5">
            <div className="flex items-center justify-between text-xs font-mono text-sage-300">
              <span className="inline-flex items-center gap-1.5 text-gold-200">
                <Sparkles className="w-3.5 h-3.5" />
                {pricingMode === 'retail' ? 'Est. India Retail Bill' : 'Live Spot Valuation'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-sage-50/10 text-sage-200">
                {grams.toFixed(2)} g
              </span>
            </div>

            <div>
              <div className="font-mono text-4xl sm:text-5xl font-bold satin-gold-text tabular-numbers tracking-tight">
                {formatINR(finalTotal)}
              </div>
              <p className="text-xs font-mono text-sage-300/80 mt-2">
                Spot Base: ₹{Math.round(perGramPrice).toLocaleString('en-IN')}/gram{' '}
                {pricingMode === 'retail' ? '(Incl. Making & 3% GST)' : '(Ex-GST)'}
              </p>
            </div>

            {/* Itemized Retail Bill Breakdown */}
            {pricingMode === 'retail' && (
              <div className="space-y-2 pt-4 border-t border-sage-200/15 text-xs font-mono">
                <div className="flex items-center justify-between text-sage-300">
                  <span>Base Metal Value</span>
                  <span className="text-sage-100 tabular-numbers">
                    {formatINR(Math.round(baseSpotValue))}
                  </span>
                </div>
                {includeCustomsPremium && (
                  <div className="flex items-center justify-between text-sage-300">
                    <span>Est. Customs / Landing (6%)</span>
                    <span className="text-sage-100 tabular-numbers">
                      +{formatINR(Math.round(customsPremiumAmount))}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-sage-300">
                  <span>Making Charges ({makingChargesPct}%)</span>
                  <span className="text-sage-100 tabular-numbers">
                    +{formatINR(Math.round(makingChargesAmount))}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sage-300">
                  <span>Indian GST (3%)</span>
                  <span className="text-gold-200 tabular-numbers">
                    +{formatINR(Math.round(gstAmount))}
                  </span>
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-sage-200/15 flex items-center justify-between text-[11px] font-mono text-sage-300/85">
              <span className="inline-flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-jade-400" />
                <span>
                  {selectedMetal === 'gold_24k'
                    ? '24K Fine 999.9'
                    : selectedMetal === 'gold_22k'
                    ? '22K Crown 916'
                    : 'Silver 999.0'}
                </span>
              </span>
              <span className="text-gold-200">
                {pricingMode === 'retail' ? 'Showroom Est.' : 'Instant Spot'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
