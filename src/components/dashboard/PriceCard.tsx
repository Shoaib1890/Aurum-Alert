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

  const getSwatchClass = () => {
    if (accentColor === 'silver') return 'swatch-silver-999';
    if (accentColor === 'crown') return 'swatch-gold-22k';
    return 'swatch-gold-24k';
  };

  const getIconBoxStyle = () => {
    if (accentColor === 'silver') return 'bg-slate-100 text-slate-700 border-slate-200';
    if (accentColor === 'crown') return 'bg-bronze-100/80 text-bronze-600 border-bronze-200';
    return 'bg-bronze-50 text-bronze-600 border-bronze-200';
  };

  const getUnitPillStyle = () => {
    if (accentColor === 'silver') return 'bg-slate-100 text-slate-700 border-slate-200/80';
    return 'bg-bronze-50 text-bronze-700 border-bronze-200/80';
  };

  return (
    <div className="editorial-card rounded-3xl relative overflow-hidden group flex flex-col justify-between">
      {/* Subtle Metallic Swatch Ribbon */}
      <div className={`h-2 w-full ${getSwatchClass()}`} />

      <div className="p-6 flex-1">
        {/* Header Row */}
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${getIconBoxStyle()}`}
            >
              {icon}
            </div>
            <div>
              <h3 className="font-serif text-lg font-bold text-obsidian-950 tracking-tight leading-snug">
                {rate.metalName}
              </h3>
              <p className="text-xs text-obsidian-500 mt-0.5">{rate.purity}</p>
            </div>
          </div>

          <span
            className={`text-[10px] px-2.5 py-1 rounded-full border font-mono font-semibold uppercase tracking-wider shrink-0 ${getUnitPillStyle()}`}
          >
            {rate.unit === '10g' ? '10g' : '1kg'}
          </span>
        </div>

        {/* Live Price Display */}
        <div className="my-6">
          {hasPrice ? (
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-obsidian-950 tabular-numbers">
                  {formatINR(rate.price)}
                </span>
                <span className="text-xs font-mono font-semibold text-obsidian-400">INR</span>
              </div>
              <p className="text-[11px] text-obsidian-500 mt-1.5 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                <span>Wholesale Spot Rate (Ex-Duty &amp; GST)</span>
              </p>
            </div>
          ) : (
            <div className="py-5 px-4 rounded-2xl bg-alabaster-100 border border-dashed border-alabaster-300 text-center">
              <span className="text-xs font-mono text-obsidian-500">Syncing live spot feed...</span>
            </div>
          )}
        </div>

        {/* Price Delta & Previous Close */}
        <div className="pt-4 border-t border-alabaster-200 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-obsidian-500 font-medium">Session Movement</span>
            {hasPrice ? (
              <div className="flex items-center gap-1.5 font-medium">
                {isPositive && (
                  <span className="inline-flex items-center gap-1 text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/80 font-mono text-[11px] font-semibold">
                    <TrendingUp className="w-3.5 h-3.5" />
                    {formatChangeDelta(rate.changeAmount)} ({formatPercentage(rate.changePercentage)})
                  </span>
                )}
                {isNegative && (
                  <span className="inline-flex items-center gap-1 text-rose-800 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200/80 font-mono text-[11px] font-semibold">
                    <TrendingDown className="w-3.5 h-3.5" />
                    {formatChangeDelta(rate.changeAmount)} ({formatPercentage(rate.changePercentage)})
                  </span>
                )}
                {isNeutral && (
                  <span className="inline-flex items-center gap-1 text-obsidian-600 bg-alabaster-100 px-2.5 py-1 rounded-lg border border-alabaster-300 font-mono text-[11px]">
                    <Minus className="w-3.5 h-3.5" />
                    Unchanged
                  </span>
                )}
              </div>
            ) : (
              <span className="text-obsidian-400 font-mono text-[11px]">Syncing</span>
            )}
          </div>

          <div className="flex items-center justify-between text-obsidian-500 text-xs">
            <span>Prior Trading Close</span>
            <span className="font-mono font-semibold text-obsidian-800 tabular-numbers">
              {rate.previousClose ? formatINR(rate.previousClose) : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Warm Alabaster Footer Strip */}
      <div className="flex items-center justify-between text-[11px] text-obsidian-500 py-3 px-6 bg-alabaster-100/80 border-t border-alabaster-200/90 font-mono">
        <span className="flex items-center gap-1.5 truncate max-w-[58%]">
          <ShieldCheck className="w-3.5 h-3.5 text-bronze-500 shrink-0" />
          <span className="truncate">GoldAPI Spot</span>
        </span>
        <span className="text-obsidian-500 text-[10px]">
          {rate.tradingDate ? formatISTTimestamp(rate.tradingDate) : 'Today'}
        </span>
      </div>
    </div>
  );
}
