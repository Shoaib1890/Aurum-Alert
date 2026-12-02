import React from 'react';
import { TrendingUp, TrendingDown, Minus, Coins, CircleDot, Shield } from 'lucide-react';
import { BullionRate, MetalType } from '@/types/bullion';
import {
  formatINR,
  formatChangeDelta,
  formatPercentage,
  formatISTTimestamp,
} from '@/lib/utils/formatters';

interface PriceOverviewProps {
  rates: Record<MetalType, BullionRate>;
  activeMetal?: MetalType;
  onSelectMetal?: (metal: MetalType) => void;
}

const SPARKLINES: Record<MetalType, string> = {
  gold_24k: 'M2 24 C 18 22, 26 16, 40 18 C 54 20, 66 10, 82 12 C 94 14, 106 6, 118 4',
  gold_22k: 'M2 25 C 18 23, 28 17, 42 19 C 56 21, 68 11, 82 13 C 96 14, 106 7, 118 5',
  silver: 'M2 26 C 16 20, 30 24, 44 15 C 58 10, 70 18, 86 11 C 98 8, 108 6, 118 3',
};

export function PriceOverview({
  rates,
  activeMetal,
  onSelectMetal,
}: PriceOverviewProps) {
  const items: Array<{
    key: MetalType;
    rate: BullionRate;
    orbGradient: string;
    strokeColor: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'gold_24k',
      rate: rates.gold_24k,
      orbGradient: 'from-gold-200 via-gold-400 to-gold-600',
      strokeColor: '#A67E31',
      icon: <Coins className="w-5 h-5 text-pine-950" />,
    },
    {
      key: 'gold_22k',
      rate: rates.gold_22k,
      orbGradient: 'from-amber-200 via-gold-500 to-amber-700',
      strokeColor: '#866322',
      icon: <CircleDot className="w-5 h-5 text-pine-950" />,
    },
    {
      key: 'silver',
      rate: rates.silver,
      orbGradient: 'from-sage-100 via-sage-300 to-pine-500',
      strokeColor: '#216349',
      icon: <Shield className="w-5 h-5 text-pine-950" />,
    },
  ];

  return (
    <div className="space-y-3.5">
      {items.map(({ key, rate, orbGradient, strokeColor, icon }) => {
        const hasPrice = rate.price !== null && rate.isAvailable;
        const isPositive = (rate.changeAmount ?? 0) > 0;
        const isNegative = (rate.changeAmount ?? 0) < 0;
        const isSelected = activeMetal === key;

        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelectMetal?.(key)}
            className={`w-full text-left rounded-[26px] px-5 sm:px-7 py-5 transition-all duration-300 cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-5 group ${
              isSelected
                ? 'bg-sage-50/95 border border-jade-500/60 shadow-[0_20px_44px_-22px_rgba(15,30,25,0.22)] -translate-y-0.5'
                : 'bg-sage-50/65 hover:bg-sage-50/90 border border-sage-300/75 hover:border-sage-400 shadow-[0_10px_28px_-20px_rgba(15,30,25,0.14)] hover:-translate-y-0.5'
            }`}
          >
            {/* Left: Sculpted Metallic Orb + Metal Identity */}
            <div className="flex items-center gap-4 min-w-[240px]">
              <div
                className={`w-12 h-12 rounded-full bg-gradient-to-br ${orbGradient} flex items-center justify-center shrink-0 shadow-md ring-4 ring-sage-200/70 group-hover:scale-105 transition-transform`}
              >
                {icon}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-lg font-bold text-pine-950 tracking-tight">
                    {rate.metalName}
                  </h3>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-sage-200/80 text-pine-800 uppercase">
                    {rate.unit}
                  </span>
                </div>
                <p className="text-xs text-pine-600 mt-0.5">{rate.purity}</p>
              </div>
            </div>

            {/* Center: Visual Micro-Sparkline & Prior Close */}
            <div className="hidden lg:flex items-center gap-6">
              <svg
                width="120"
                height="30"
                viewBox="0 0 120 30"
                fill="none"
                className="overflow-visible opacity-85 group-hover:opacity-100 transition-opacity"
              >
                <path
                  d={SPARKLINES[key]}
                  stroke={isNegative ? '#B43B3B' : strokeColor}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle
                  cx="118"
                  cy={key === 'gold_24k' ? 4 : key === 'gold_22k' ? 5 : 3}
                  r="3"
                  fill={isNegative ? '#B43B3B' : strokeColor}
                />
              </svg>

              <div className="text-left font-mono">
                <div className="text-[10px] uppercase tracking-wider text-pine-500">
                  Prior Close
                </div>
                <div className="text-xs font-semibold text-pine-800 tabular-numbers">
                  {rate.previousClose ? formatINR(rate.previousClose) : '—'}
                </div>
              </div>
            </div>

            {/* Right: Live Price + Movement Pill */}
            <div className="flex items-center justify-between md:justify-end gap-5">
              <div className="md:text-right">
                <div className="flex items-baseline gap-1.5 md:justify-end">
                  <span className="font-mono text-2xl sm:text-3xl font-bold text-pine-950 tabular-numbers tracking-tight">
                    {hasPrice ? formatINR(rate.price) : 'Syncing...'}
                  </span>
                  <span className="text-[11px] font-mono font-semibold text-pine-500">INR</span>
                </div>
                <div className="text-[10px] font-mono text-pine-500 mt-0.5">
                  {rate.tradingDate ? formatISTTimestamp(rate.tradingDate) : 'Wholesale Spot'}
                </div>
              </div>

              {hasPrice && (
                <div className="shrink-0">
                  {isPositive && (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-jade-50 border border-jade-100 text-jade-700 font-mono text-xs font-semibold">
                      <TrendingUp className="w-3.5 h-3.5" />
                      {formatPercentage(rate.changePercentage)}
                    </span>
                  )}
                  {isNegative && (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-100/75 border border-rose-200 text-rose-800 font-mono text-xs font-semibold">
                      <TrendingDown className="w-3.5 h-3.5" />
                      {formatPercentage(rate.changePercentage)}
                    </span>
                  )}
                  {!isPositive && !isNegative && (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-sage-200/70 text-pine-700 font-mono text-xs">
                      <Minus className="w-3.5 h-3.5" />
                      0.00%
                    </span>
                  )}
                </div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
