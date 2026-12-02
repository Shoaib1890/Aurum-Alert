'use client';

import React, { useState } from 'react';
import { Scale, Sparkles } from 'lucide-react';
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

export function BullionCalculator({ overview }: BullionCalculatorProps) {
  const [selectedMetal, setSelectedMetal] = useState<MetalType>('gold_24k');
  const [quantity, setQuantity] = useState<number>(10);
  const [unit, setUnit] = useState<'grams' | 'tola' | 'troy_oz' | 'kilo'>('grams');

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
  const estimatedValue = Math.round(grams * perGramPrice);
  const sliderMax = unit === 'kilo' ? 10 : unit === 'troy_oz' ? 50 : unit === 'tola' ? 50 : 250;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
      {/* Left 7 Columns: Tactile Interactive Controls directly on the Sage Canvas */}
      <div className="lg:col-span-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-jade-700 font-semibold">
              <span className="w-4 h-px bg-jade-600" />
              <span>Valuation Studio</span>
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-pine-950 tracking-tight mt-1">
              Physical Bullion Calculator
            </h3>
          </div>

          {/* Sleek Metal Pills */}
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

        {/* Tactile Range Slider + Weight & Unit Inputs */}
        <div className="space-y-5 pt-2">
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
                Live Spot Valuation
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-sage-50/10 text-sage-200">
                {grams.toFixed(2)} g
              </span>
            </div>

            <div>
              <div className="font-mono text-4xl sm:text-5xl font-bold satin-gold-text tabular-numbers tracking-tight">
                {formatINR(estimatedValue)}
              </div>
              <p className="text-xs font-mono text-sage-300/80 mt-2">
                Spot Base: ₹{Math.round(perGramPrice).toLocaleString('en-IN')}/gram (Ex-GST)
              </p>
            </div>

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
              <span className="text-gold-200">Instant Math</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
