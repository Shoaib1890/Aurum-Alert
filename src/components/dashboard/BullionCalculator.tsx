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
    <div className="editorial-card rounded-[28px] p-6 sm:p-8 relative overflow-hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-alabaster-200">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-bronze-50 border border-bronze-200/80 flex items-center justify-center text-bronze-600 shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif text-2xl font-bold text-obsidian-950 tracking-tight">
                Bullion Valuation Calculator
              </h3>
              <span className="text-[10px] font-mono font-semibold text-bronze-700 bg-bronze-100/80 px-2.5 py-0.5 rounded-full border border-bronze-200/80 uppercase">
                Live Formula
              </span>
            </div>
            <p className="text-xs sm:text-sm text-obsidian-600 mt-0.5">
              Instantly compute physical portfolio worth using today&apos;s live international spot rates.
            </p>
          </div>
        </div>

        {/* Metal Switcher */}
        <div className="inline-flex rounded-xl bg-alabaster-100 p-1 border border-alabaster-300/80 text-xs font-medium self-start md:self-auto">
          <button
            onClick={() => setSelectedMetal('gold_24k')}
            className={`px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
              selectedMetal === 'gold_24k'
                ? 'bg-obsidian-950 text-alabaster-50 shadow-xs'
                : 'text-obsidian-600 hover:text-obsidian-950'
            }`}
          >
            24K Gold
          </button>
          <button
            onClick={() => setSelectedMetal('gold_22k')}
            className={`px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
              selectedMetal === 'gold_22k'
                ? 'bg-obsidian-950 text-alabaster-50 shadow-xs'
                : 'text-obsidian-600 hover:text-obsidian-950'
            }`}
          >
            22K Gold
          </button>
          <button
            onClick={() => setSelectedMetal('silver')}
            className={`px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
              selectedMetal === 'silver'
                ? 'bg-obsidian-950 text-alabaster-50 shadow-xs'
                : 'text-obsidian-600 hover:text-obsidian-950'
            }`}
          >
            Silver 999
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-6">
        {/* Input Parameters */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-obsidian-500 mb-2">
              Quantity / Weight
            </label>
            <input
              type="number"
              min="0.1"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(0, parseFloat(e.target.value) || 0))}
              className="w-full bg-alabaster-50 border border-alabaster-300 rounded-xl px-4 py-3.5 text-obsidian-950 font-mono text-base font-medium focus:outline-none focus:border-bronze-500 focus:bg-white transition-colors"
              placeholder="10"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-obsidian-500 mb-2">
              Measurement Unit
            </label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as 'grams' | 'tola' | 'troy_oz' | 'kilo')}
              className="w-full bg-alabaster-50 border border-alabaster-300 rounded-xl px-4 py-3.5 text-obsidian-950 font-sans text-sm font-medium focus:outline-none focus:border-bronze-500 focus:bg-white transition-colors cursor-pointer"
            >
              <option value="grams">Grams (g)</option>
              <option value="tola">Tola (11.66g — India Standard)</option>
              <option value="troy_oz">Troy Ounces (31.10g)</option>
              <option value="kilo">Kilograms (kg)</option>
            </select>
          </div>
        </div>

        {/* High-Contrast Dark Espresso Valuation Anchor Card */}
        <div className="lg:col-span-5 bg-obsidian-950 text-alabaster-50 p-6 rounded-2xl flex flex-col justify-between shadow-lg">
          <div className="flex items-center justify-between text-xs text-obsidian-400 font-mono mb-2">
            <span>Estimated Spot Worth</span>
            <span className="text-bronze-300">≈ {grams.toFixed(2)} g</span>
          </div>

          <div className="my-2">
            <div className="text-3xl sm:text-4xl font-bold champagne-gradient-text font-mono tabular-numbers tracking-tight">
              {formatINR(estimatedValue)}
            </div>
            <div className="text-[11px] text-obsidian-400 font-mono mt-1.5">
              Spot Base: ₹{Math.round(perGramPrice).toLocaleString('en-IN')}/gram (Ex-GST)
            </div>
          </div>

          <div className="pt-3.5 mt-3 border-t border-obsidian-800 text-[11px] text-obsidian-400 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-bronze-300" />
              <span>Real-time Computation</span>
            </span>
            <span className="text-bronze-300 font-mono">Instant</span>
          </div>
        </div>
      </div>
    </div>
  );
}
