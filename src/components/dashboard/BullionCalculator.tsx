'use client';

import React, { useState } from 'react';
import { Calculator, Scale } from 'lucide-react';
import { BullionOverview, MetalType } from '@/types/bullion';
import { formatINR } from '@/lib/utils/formatters';

interface BullionCalculatorProps {
  overview: BullionOverview;
}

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

  return (
    <div className="velvet-card rounded-3xl p-6 sm:p-8 relative overflow-hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-blush-200/10">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blush-500/15 border border-blush-400/30 flex items-center justify-center text-blush-300 shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
                Portfolio Valuation Calculator
              </h3>
              <span className="text-[10px] font-mono font-semibold text-blush-200 bg-blush-500/15 px-2.5 py-0.5 rounded-md border border-blush-400/25 uppercase">
                Live Formula
              </span>
            </div>
            <p className="text-xs sm:text-sm text-plum-300 mt-0.5">
              Compute instant bullion spot valuation across grams, tolas, troy ounces, or kilograms.
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-plum-950/75 p-1 border border-blush-300/15 text-xs font-semibold self-start md:self-auto">
          <button
            onClick={() => setSelectedMetal('gold_24k')}
            className={`px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
              selectedMetal === 'gold_24k'
                ? 'bg-gradient-to-r from-blush-500 to-fuchsia-500 text-white shadow-sm'
                : 'text-plum-300 hover:text-white'
            }`}
          >
            24K Gold
          </button>
          <button
            onClick={() => setSelectedMetal('gold_22k')}
            className={`px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
              selectedMetal === 'gold_22k'
                ? 'bg-gradient-to-r from-blush-500 to-fuchsia-500 text-white shadow-sm'
                : 'text-plum-300 hover:text-white'
            }`}
          >
            22K Gold
          </button>
          <button
            onClick={() => setSelectedMetal('silver')}
            className={`px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
              selectedMetal === 'silver'
                ? 'bg-gradient-to-r from-blush-500 to-fuchsia-500 text-white shadow-sm'
                : 'text-plum-300 hover:text-white'
            }`}
          >
            Silver 999
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-6">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-plum-300 mb-2">
              Quantity / Weight
            </label>
            <input
              type="number"
              min="0.1"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(0, parseFloat(e.target.value) || 0))}
              className="w-full bg-plum-950/80 border border-blush-300/20 rounded-xl px-4 py-3.5 text-white font-mono text-base font-semibold focus:outline-none focus:border-blush-400 transition-colors"
              placeholder="10"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-plum-300 mb-2">
              Measurement Unit
            </label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as 'grams' | 'tola' | 'troy_oz' | 'kilo')}
              className="w-full bg-plum-950/80 border border-blush-300/20 rounded-xl px-4 py-3.5 text-white font-sans text-sm font-medium focus:outline-none focus:border-blush-400 transition-colors cursor-pointer"
            >
              <option value="grams" className="bg-plum-950">Grams (g)</option>
              <option value="tola" className="bg-plum-950">Tola (11.66g — India Standard)</option>
              <option value="troy_oz" className="bg-plum-950">Troy Ounces (31.10g)</option>
              <option value="kilo" className="bg-plum-950">Kilograms (kg)</option>
            </select>
          </div>
        </div>

        {/* Rose-Plum Valuation Result Card */}
        <div className="lg:col-span-5 rose-spotlight text-white p-6 rounded-2xl flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-blush-500/25 blur-2xl pointer-events-none" />

          <div className="relative z-10 flex items-center justify-between text-xs text-plum-300 font-mono mb-2">
            <span>Estimated Spot Worth</span>
            <span className="text-blush-300">≈ {grams.toFixed(2)} g</span>
          </div>

          <div className="relative z-10 my-2">
            <div className="text-3xl sm:text-4xl font-bold rosegold-shimmer-text font-mono tabular-numbers tracking-tight">
              {formatINR(estimatedValue)}
            </div>
            <div className="text-[11px] text-plum-300 font-mono mt-1.5">
              Spot Base: ₹{Math.round(perGramPrice).toLocaleString('en-IN')}/gram (Ex-GST)
            </div>
          </div>

          <div className="relative z-10 pt-3.5 mt-3 border-t border-blush-200/15 text-[11px] text-plum-300 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-blush-400" />
              <span>Real-time Computation</span>
            </span>
            <span className="text-blush-300 font-mono">Instant</span>
          </div>
        </div>
      </div>
    </div>
  );
}
