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
      label: 'XAU 24K (10g)',
      price: g24k.price ? formatINR(g24k.price) : 'Syncing...',
      change: g24k.changePercentage !== null ? formatPercentage(g24k.changePercentage) : 'LIVE',
      isUp: (g24k.changePercentage ?? 0) >= 0,
    },
    {
      label: 'XAU 22K (10g)',
      price: g22k.price ? formatINR(g22k.price) : 'Syncing...',
      change: g22k.changePercentage !== null ? formatPercentage(g22k.changePercentage) : 'LIVE',
      isUp: (g22k.changePercentage ?? 0) >= 0,
    },
    {
      label: 'XAG 999 (1kg)',
      price: silver.price ? formatINR(silver.price) : 'Syncing...',
      change: silver.changePercentage !== null ? formatPercentage(silver.changePercentage) : 'LIVE',
      isUp: (silver.changePercentage ?? 0) >= 0,
    },
    {
      label: 'AU / AG RATIO',
      price: ratio,
      change: 'SPOT',
      isUp: true,
    },
    {
      label: 'TELEGRAM CRON',
      price: '07:00 AM IST',
      change: 'EXACT',
      isUp: true,
    },
    {
      label: 'QUOTE SOURCE',
      price: 'GOLDAPI / INR',
      change: 'EX-GST',
      isUp: true,
    },
  ];

  return (
    <div className="w-full bg-plum-950/90 text-plum-100 border-b border-blush-300/15 overflow-hidden py-2 select-none text-xs backdrop-blur-md">
      <div className="flex w-[200%] animate-ticker">
        {[...items, ...items, ...items].map((item, idx) => (
          <div key={idx} className="flex items-center gap-2.5 px-6 shrink-0 font-mono">
            <span className="text-plum-400 font-medium tracking-wider text-[10px]">
              {item.label}
            </span>
            <span className="text-blush-50 font-semibold tabular-numbers">
              {item.price}
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                item.isUp
                  ? 'bg-emerald-400/15 text-emerald-300'
                  : 'bg-blush-500/20 text-blush-300'
              }`}
            >
              {item.change}
            </span>
            <span className="text-plum-700 ml-3">•</span>
          </div>
        ))}
      </div>
    </div>
  );
}
