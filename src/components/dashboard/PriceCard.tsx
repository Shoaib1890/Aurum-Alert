import React from 'react';
import { TrendingUp, TrendingDown, Minus, ShieldCheck } from 'lucide-react';
import { BullionRate } from '@/types/bullion';
import {
  formatINR,
  formatChangeDelta,
  formatPercentage,
  formatISTTimestamp,
} from '@/lib/utils/formatters';

interface PriceCardProps {
  rate: BullionRate;
  icon?: React.ReactNode;
  accentColor?: 'gold' | 'silver' | 'crown';
}

export function PriceCard({ rate, icon, accentColor = 'gold' }: PriceCardProps) {
  const hasPrice = rate.price !== null && rate.isAvailable;
  const isPositive = (rate.changeAmount ?? 0) > 0;
  const isNegative = (rate.changeAmount ?? 0) < 0;
  const isNeutral = (rate.changeAmount ?? 0) === 0;

  const getTopStripe = () => {
    if (accentColor === 'silver') return 'from-sage-400 via-sage-500 to-pine-700';
    if (accentColor === 'crown') return 'from-gold-400 via-gold-500 to-jade-600';
    return 'from-gold-300 via-gold-500 to-pine-800';
  };

  const getIconBox = () => {
    if (accentColor === 'silver') return 'bg-sage-200/80 text-pine-800 border-sage-300';
    return 'bg-gold-100/75 text-gold-600 border-gold-200';
  };

  return (
    <div className="sage-card rounded-3xl relative overflow-hidden group flex flex-col justify-between">
      <div className={`h-1.5 w-full bg-gradient-to-r ${getTopStripe()}`} />

      <div className="p-6 flex-1">
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${getIconBox()}`}
            >
              {icon}
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-pine-950 tracking-tight">
                {rate.metalName}
              </h3>
              <p className="text-[11px] text-pine-600 mt-0.5">{rate.purity}</p>
            </div>
          </div>

          <span className="text-[10px] px-2.5 py-1 rounded-lg border border-sage-300 bg-sage-200/70 text-pine-800 font-mono font-semibold uppercase shrink-0">
            {rate.unit}
          </span>
        </div>

        <div className="my-5">
          {hasPrice ? (
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-pine-950 tabular-numbers">
                  {formatINR(rate.price)}
                </span>
                <span className="text-xs font-mono font-semibold text-pine-500">INR</span>
              </div>
              <p className="text-[11px] text-pine-600 mt-1.5 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-jade-500" />
                <span>Wholesale Spot (Ex-Duty &amp; GST)</span>
              </p>
            </div>
          ) : (
            <div className="py-4 px-3.5 rounded-xl bg-sage-200/60 border border-dashed border-sage-400 text-center">
              <span className="text-xs font-mono text-pine-600">Syncing live spot feed...</span>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-sage-300/70 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-pine-600 font-medium">Session Movement</span>
            {hasPrice ? (
              <div className="flex items-center gap-1.5 font-medium">
                {isPositive && (
                  <span className="inline-flex items-center gap-1 text-jade-700 bg-jade-50 px-2.5 py-1 rounded-lg border border-jade-100 font-mono text-[11px] font-semibold">
                    <TrendingUp className="w-3.5 h-3.5" />
                    {formatChangeDelta(rate.changeAmount)} ({formatPercentage(rate.changePercentage)})
                  </span>
                )}
                {isNegative && (
                  <span className="inline-flex items-center gap-1 text-rose-800 bg-rose-100/70 px-2.5 py-1 rounded-lg border border-rose-200/80 font-mono text-[11px] font-semibold">
                    <TrendingDown className="w-3.5 h-3.5" />
                    {formatChangeDelta(rate.changeAmount)} ({formatPercentage(rate.changePercentage)})
                  </span>
                )}
                {isNeutral && (
                  <span className="inline-flex items-center gap-1 text-pine-700 bg-sage-200/70 px-2.5 py-1 rounded-lg border border-sage-300 font-mono text-[11px]">
                    <Minus className="w-3.5 h-3.5" />
                    Unchanged
                  </span>
                )}
              </div>
            ) : (
              <span className="text-pine-500 font-mono text-[11px]">Syncing</span>
            )}
          </div>

          <div className="flex items-center justify-between text-pine-600 text-xs">
            <span>Prior Trading Close</span>
            <span className="font-mono font-semibold text-pine-900 tabular-numbers">
              {rate.previousClose ? formatINR(rate.previousClose) : '—'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-pine-600 py-3 px-6 bg-sage-200/55 border-t border-sage-300/70 font-mono">
        <span className="flex items-center gap-1.5 truncate max-w-[58%]">
          <ShieldCheck className="w-3.5 h-3.5 text-jade-600 shrink-0" />
          <span className="truncate">GoldAPI Spot</span>
        </span>
        <span className="text-pine-600 text-[10px]">
          {rate.tradingDate ? formatISTTimestamp(rate.tradingDate) : 'Today'}
        </span>
      </div>
    </div>
  );
}
