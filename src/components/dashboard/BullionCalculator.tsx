'use client';

import React, { useState } from 'react';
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
    <div className="space-y-8">
      {/* Unboxed Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-pine-900/20">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-jade-700 font-semibold">
            04 / Valuation Ledger
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-bold text-pine-950 tracking-tight mt-1">
            Physical Portfolio Calculator
          </h3>
        </div>

        {/* Underline Metal Selector (Zero Pill Box!) */}
        <div className="flex items-center gap-6 text-xs font-mono">
          {([
            { id: 'gold_24k', label: '24K Gold' },
            { id: 'gold_22k', label: '22K Gold' },
            { id: 'silver', label: 'Silver 999' },
          ] as const).map((item) => (
            <button
              key={item.id}
              onClick={() => setSelectedMetal(item.id)}
              className={`pb-1.5 border-b-2 transition-all cursor-pointer ${
                selectedMetal === item.id
                  ? 'text-pine-950 border-pine-950 font-semibold'
                  : 'text-pine-500 border-transparent hover:text-pine-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Open 2-Column Swiss Ledger Split with Hairline Divider (Zero Boxes!) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-0 lg:divide-x lg:divide-pine-900/15 items-center">
        {/* Left: Minimalist Underline Architectural Inputs */}
        <div className="lg:col-span-6 lg:pr-12 grid grid-cols-1 sm:grid-cols-2 gap-8">
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-widest text-pine-600 mb-3">
              Weight / Quantity
            </label>
            <input
              type="number"
              min="0.1"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(0, parseFloat(e.target.value) || 0))}
              className="w-full bg-transparent border-0 border-b-2 border-pine-900/30 focus:border-pine-950 pb-2.5 text-pine-950 font-mono text-3xl font-bold focus:outline-none transition-colors tabular-numbers"
              placeholder="10"
            />
            <p className="text-[11px] font-mono text-pine-500 mt-2">
              Net pure weight: {grams.toFixed(2)} g
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-widest text-pine-600 mb-3">
              Unit Standard
            </label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as 'grams' | 'tola' | 'troy_oz' | 'kilo')}
              className="w-full bg-transparent border-0 border-b-2 border-pine-900/30 focus:border-pine-950 pb-3.5 pt-2 text-pine-950 font-sans text-lg font-semibold focus:outline-none transition-colors cursor-pointer"
            >
              <option value="grams" className="bg-sage-100">Grams (g)</option>
              <option value="tola" className="bg-sage-100">Tola (11.66g)</option>
              <option value="troy_oz" className="bg-sage-100">Troy Ounces (31.10g)</option>
              <option value="kilo" className="bg-sage-100">Kilograms (kg)</option>
            </select>
            <p className="text-[11px] font-mono text-pine-500 mt-2">
              Indian &amp; global bullion units
            </p>
          </div>
        </div>

        {/* Right: Open Monumental INR Valuation Readout */}
        <div className="lg:col-span-6 lg:pl-12 space-y-3">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-jade-700 font-semibold">
            Estimated Spot Valuation (Ex-GST)
          </div>
          <div className="font-mono text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight text-pine-950 tabular-numbers leading-none">
            {formatINR(estimatedValue)}
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-mono text-pine-600">
            <span>
              Spot Base:{' '}
              <strong className="text-pine-950">
                ₹{Math.round(perGramPrice).toLocaleString('en-IN')}/g
              </strong>
            </span>
            <span className="text-sage-400">•</span>
            <span>Real-time live formula</span>
          </div>
        </div>
      </div>
    </div>
  );
}
