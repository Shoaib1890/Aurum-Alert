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
    if (accentColor === 'silver') return 'from-slate-400 via-glacier-400 to-cobalt-500';
    if (accentColor === 'crown') return 'from-amber-500 via-gold-400 to-cobalt-500';
    return 'from-gold-500 via-gold-300 to-cobalt-600';
  };

  const getIconBox = () => {
    if (accentColor === 'silver') return 'bg-glacier-100 text-navy-700 border-glacier-300';
    return 'bg-gold-50 text-gold-600 border-gold-200';
  };

  return (
    <div className="bento-card rounded-3xl relative overflow-hidden group flex flex-col justify-between">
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
              <h3 className="font-display text-base font-bold text-navy-950 tracking-tight">
                {rate.metalName}
              </h3>
              <p className="text-[11px] text-navy-500 mt-0.5">{rate.purity}</p>
            </div>
          </div>

          <span className="text-[10px] px-2.5 py-1 rounded-lg border border-glacier-300 bg-glacier-100 text-navy-700 font-mono font-semibold uppercase shrink-0">
            {rate.unit}
          </span>
        </div>

        <div className="my-5">
          {hasPrice ? (
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-navy-950 tabular-numbers">
                  {formatINR(rate.price)}
                </span>
                <span className="text-xs font-mono font-semibold text-navy-400">INR</span>
              </div>
              <p className="text-[11px] text-navy-500 mt-1.5 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>Wholesale Spot (Ex-Duty &amp; GST)</span>
              </p>
            </div>
          ) : (
            <div className="py-4 px-3.5 rounded-xl bg-glacier-100 border border-dashed border-glacier-300 text-center">
              <span className="text-xs font-mono text-navy-500">Syncing live spot feed...</span>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-glacier-200 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-navy-500 font-medium">Session Movement</span>
            {hasPrice ? (
              <div className="flex items-center gap-1.5 font-medium">
                {isPositive && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 font-mono text-[11px] font-semibold">
                    <TrendingUp className="w-3.5 h-3.5" />
                    {formatChangeDelta(rate.changeAmount)} ({formatPercentage(rate.changePercentage)})
                  </span>
                )}
                {isNegative && (
                  <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200 font-mono text-[11px] font-semibold">
                    <TrendingDown className="w-3.5 h-3.5" />
                    {formatChangeDelta(rate.changeAmount)} ({formatPercentage(rate.changePercentage)})
                  </span>
                )}
                {isNeutral && (
                  <span className="inline-flex items-center gap-1 text-navy-600 bg-glacier-100 px-2.5 py-1 rounded-lg border border-glacier-300 font-mono text-[11px]">
                    <Minus className="w-3.5 h-3.5" />
                    Unchanged
                  </span>
                )}
              </div>
            ) : (
              <span className="text-navy-400 font-mono text-[11px]">Syncing</span>
            )}
          </div>

          <div className="flex items-center justify-between text-navy-500 text-xs">
            <span>Prior Trading Close</span>
            <span className="font-mono font-semibold text-navy-900 tabular-numbers">
              {rate.previousClose ? formatINR(rate.previousClose) : '—'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-navy-500 py-3 px-6 bg-glacier-100/75 border-t border-glacier-200 font-mono">
        <span className="flex items-center gap-1.5 truncate max-w-[58%]">
          <ShieldCheck className="w-3.5 h-3.5 text-cobalt-600 shrink-0" />
          <span className="truncate">GoldAPI Spot</span>
        </span>
        <span className="text-navy-500 text-[10px]">
          {rate.tradingDate ? formatISTTimestamp(rate.tradingDate) : 'Today'}
        </span>
      </div>
    </div>
  );
}
