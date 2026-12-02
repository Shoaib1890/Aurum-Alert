import React from 'react';
import { BullionOverview } from '@/types/bullion';
import { formatINR, formatPercentage } from '@/lib/utils/formatters';

interface MarketTickerTapeProps {
  overview: BullionOverview;
}

export function MarketTickerTape({ overview }: MarketTickerTapeProps) {
  const g24k = overview.rates.gold_24k;
  const g22k = overview.rates.gold_22k;
  const silver = overview.rates.silver;

  const ratio =
    g24k.price && silver.price
      ? ((g24k.price / 10) / (silver.price / 1000)).toFixed(2)
      : '—';

  const items = [
    {
      label: '24K GOLD (10g)',
      price: g24k.price ? formatINR(g24k.price) : 'Syncing...',
      change: g24k.changePercentage !== null ? formatPercentage(g24k.changePercentage) : 'LIVE',
      isUp: (g24k.changePercentage ?? 0) >= 0,
    },
    {
      label: '22K GOLD (10g)',
      price: g22k.price ? formatINR(g22k.price) : 'Syncing...',
      change: g22k.changePercentage !== null ? formatPercentage(g22k.changePercentage) : 'LIVE',
      isUp: (g22k.changePercentage ?? 0) >= 0,
    },
    {
      label: 'FINE SILVER (1kg)',
      price: silver.price ? formatINR(silver.price) : 'Syncing...',
      change: silver.changePercentage !== null ? formatPercentage(silver.changePercentage) : 'LIVE',
      isUp: (silver.changePercentage ?? 0) >= 0,
    },
    {
      label: 'GOLD / SILVER RATIO',
      price: ratio,
      change: 'SPOT',
      isUp: true,
    },
    {
      label: 'DAILY TELEGRAM',
      price: '07:00 AM IST',
      change: 'EXACT',
      isUp: true,
    },
    {
      label: 'BENCHMARK FEED',
      price: 'FOREX / INR',
      change: 'EX-GST',
      isUp: true,
    },
  ];

  return (
    <div className="w-full bg-obsidian-950 text-alabaster-100 border-b border-obsidian-800 overflow-hidden py-2.5 select-none text-xs">
      <div className="flex w-[200%] animate-ticker">
        {[...items, ...items, ...items].map((item, idx) => (
          <div key={idx} className="flex items-center gap-2.5 px-6 shrink-0 font-mono">
            <span className="text-obsidian-400 font-medium tracking-wider text-[10px]">
              {item.label}
            </span>
            <span className="text-alabaster-50 font-semibold tabular-numbers">
              {item.price}
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${
                item.isUp
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-rose-500/15 text-rose-300'
              }`}
            >
              {item.change}
            </span>
            <span className="text-obsidian-700 ml-3">•</span>
          </div>
        ))}
      </div>
    </div>
  );
}
