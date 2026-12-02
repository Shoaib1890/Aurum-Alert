import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { BullionRate, MetalType } from '@/types/bullion';
import {
  formatINR,
  formatChangeDelta,
  formatPercentage,
  formatISTTimestamp,
} from '@/lib/utils/formatters';

interface PriceOverviewProps {
  rates: Record<MetalType, BullionRate>;
}

export function PriceOverview({ rates }: PriceOverviewProps) {
  const rows: Array<{
    index: string;
    key: MetalType;
    rate: BullionRate;
    dotClass: string;
  }> = [
    { index: '01', key: 'gold_24k', rate: rates.gold_24k, dotClass: 'bg-gold-500' },
    { index: '02', key: 'gold_22k', rate: rates.gold_22k, dotClass: 'bg-gold-400' },
    { index: '03', key: 'silver', rate: rates.silver, dotClass: 'bg-pine-600' },
  ];

  return (
    <div className="divide-y divide-pine-900/15 border-b border-pine-900/15">
      {/* Column Header Row (Desktop) */}
      <div className="hidden md:grid grid-cols-12 gap-4 py-3 text-[11px] font-mono uppercase tracking-wider text-pine-500">
        <div className="col-span-4">Benchmark Metal &amp; Fineness</div>
        <div className="col-span-3 text-right">Live Spot Rate</div>
        <div className="col-span-2 text-right">Session Delta</div>
        <div className="col-span-2 text-right">Prior Close</div>
        <div className="col-span-1 text-right">Unit</div>
      </div>

      {rows.map(({ index, key, rate, dotClass }) => {
        const hasPrice = rate.price !== null && rate.isAvailable;
        const isPositive = (rate.changeAmount ?? 0) > 0;
        const isNegative = (rate.changeAmount ?? 0) < 0;

        return (
          <div
            key={key}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 py-6 items-center hover:bg-sage-200/40 -mx-3 px-3 rounded-xl transition-colors"
          >
            {/* Metal Identity */}
            <div className="md:col-span-4 flex items-start gap-4">
              <span className="text-xs font-mono text-pine-400 pt-1">{index}</span>
              <div>
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${dotClass}`} />
                  <h3 className="font-display text-lg font-bold text-pine-950 tracking-tight">
                    {rate.metalName}
                  </h3>
                </div>
                <p className="text-xs text-pine-600 mt-0.5">{rate.purity}</p>
                <p className="text-[10px] font-mono text-pine-500 mt-1">
                  {rate.tradingDate ? formatISTTimestamp(rate.tradingDate) : 'Live Spot'}
                </p>
              </div>
            </div>

            {/* Live Spot Price */}
            <div className="md:col-span-3 md:text-right pl-8 md:pl-0">
              {hasPrice ? (
                <div className="inline-flex md:justify-end items-baseline gap-1.5">
                  <span className="font-mono text-2xl sm:text-3xl font-bold text-pine-950 tabular-numbers">
                    {formatINR(rate.price)}
                  </span>
                  <span className="text-[11px] font-mono text-pine-500">INR</span>
                </div>
              ) : (
                <span className="text-xs font-mono text-pine-500">Syncing...</span>
              )}
            </div>

            {/* Session Movement */}
            <div className="md:col-span-2 md:text-right pl-8 md:pl-0">
              {hasPrice ? (
                <div className="inline-flex items-center gap-1 font-mono text-xs font-semibold">
                  {isPositive && (
                    <span className="inline-flex items-center gap-1 text-jade-700">
                      <TrendingUp className="w-3.5 h-3.5" />
                      {formatChangeDelta(rate.changeAmount)} ({formatPercentage(rate.changePercentage)})
                    </span>
                  )}
                  {isNegative && (
                    <span className="inline-flex items-center gap-1 text-rose-800">
                      <TrendingDown className="w-3.5 h-3.5" />
                      {formatChangeDelta(rate.changeAmount)} ({formatPercentage(rate.changePercentage)})
                    </span>
                  )}
                  {!isPositive && !isNegative && (
                    <span className="inline-flex items-center gap-1 text-pine-600">
                      <Minus className="w-3.5 h-3.5" />
                      0.00%
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-xs font-mono text-pine-400">—</span>
              )}
            </div>

            {/* Prior Close */}
            <div className="md:col-span-2 md:text-right pl-8 md:pl-0 font-mono text-sm text-pine-700 tabular-numbers">
              <span className="md:hidden text-[11px] text-pine-500 mr-2">Prior Close:</span>
              {rate.previousClose ? formatINR(rate.previousClose) : '—'}
            </div>

            {/* Unit */}
            <div className="hidden md:block md:col-span-1 text-right font-mono text-xs font-semibold text-pine-600 uppercase">
              {rate.unit}
            </div>
          </div>
        );
      })}
    </div>
  );
}
