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
    if (accentColor === 'silver') return 'from-slate-300 via-blush-200 to-fuchsia-400';
    if (accentColor === 'crown') return 'from-gold-400 via-blush-400 to-fuchsia-500';
    return 'from-gold-300 via-blush-400 to-blush-600';
  };

  const getIconBox = () => {
    if (accentColor === 'silver') return 'bg-plum-800/80 text-plum-100 border-plum-600/50';
    return 'bg-blush-500/15 text-gold-300 border-blush-400/25';
  };

  return (
    <div className="velvet-card rounded-3xl relative overflow-hidden group flex flex-col justify-between">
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
              <h3 className="font-display text-base font-bold text-white tracking-tight">
                {rate.metalName}
              </h3>
              <p className="text-[11px] text-plum-400 mt-0.5">{rate.purity}</p>
            </div>
          </div>

          <span className="text-[10px] px-2.5 py-1 rounded-lg border border-blush-300/20 bg-plum-950/70 text-blush-200 font-mono font-semibold uppercase shrink-0">
            {rate.unit}
          </span>
        </div>

        <div className="my-5">
          {hasPrice ? (
            <div>
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-3xl sm:text-4xl font-bold font-mono tracking-tight tabular-numbers ${
                    accentColor === 'silver' ? 'text-white' : 'rosegold-shimmer-text'
                  }`}
                >
                  {formatINR(rate.price)}
                </span>
                <span className="text-xs font-mono font-semibold text-plum-400">INR</span>
              </div>
              <p className="text-[11px] text-plum-400 mt-1.5 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>Wholesale Spot (Ex-Duty &amp; GST)</span>
              </p>
            </div>
          ) : (
            <div className="py-4 px-3.5 rounded-xl bg-plum-950/60 border border-dashed border-plum-700 text-center">
              <span className="text-xs font-mono text-plum-300">Syncing live spot feed...</span>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-blush-200/10 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-plum-400 font-medium">Session Movement</span>
            {hasPrice ? (
              <div className="flex items-center gap-1.5 font-medium">
                {isPositive && (
                  <span className="inline-flex items-center gap-1 text-emerald-300 bg-emerald-500/15 px-2.5 py-1 rounded-lg border border-emerald-400/25 font-mono text-[11px] font-semibold">
                    <TrendingUp className="w-3.5 h-3.5" />
                    {formatChangeDelta(rate.changeAmount)} ({formatPercentage(rate.changePercentage)})
                  </span>
                )}
                {isNegative && (
                  <span className="inline-flex items-center gap-1 text-blush-200 bg-blush-500/20 px-2.5 py-1 rounded-lg border border-blush-400/30 font-mono text-[11px] font-semibold">
                    <TrendingDown className="w-3.5 h-3.5" />
                    {formatChangeDelta(rate.changeAmount)} ({formatPercentage(rate.changePercentage)})
                  </span>
                )}
                {isNeutral && (
                  <span className="inline-flex items-center gap-1 text-plum-300 bg-plum-800/70 px-2.5 py-1 rounded-lg border border-plum-600/40 font-mono text-[11px]">
                    <Minus className="w-3.5 h-3.5" />
                    Unchanged
                  </span>
                )}
              </div>
            ) : (
              <span className="text-plum-400 font-mono text-[11px]">Syncing</span>
            )}
          </div>

          <div className="flex items-center justify-between text-plum-400 text-xs">
            <span>Prior Trading Close</span>
            <span className="font-mono font-semibold text-plum-100 tabular-numbers">
              {rate.previousClose ? formatINR(rate.previousClose) : '—'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-plum-400 py-3 px-6 bg-plum-950/65 border-t border-blush-200/10 font-mono">
        <span className="flex items-center gap-1.5 truncate max-w-[58%]">
          <ShieldCheck className="w-3.5 h-3.5 text-blush-400 shrink-0" />
          <span className="truncate">GoldAPI Spot</span>
        </span>
        <span className="text-plum-400 text-[10px]">
          {rate.tradingDate ? formatISTTimestamp(rate.tradingDate) : 'Today'}
        </span>
      </div>
    </div>
  );
}
