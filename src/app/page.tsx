'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { BenchmarkExplainer } from '@/components/dashboard/BenchmarkExplainer';
import { PriceOverview } from '@/components/dashboard/PriceOverview';
import { HistoricalChart } from '@/components/dashboard/HistoricalChart';
import { BullionVaultCanvas } from '@/components/3d/BullionVaultCanvas';
import { BullionCalculator } from '@/components/dashboard/BullionCalculator';
import { MarketTickerTape } from '@/components/dashboard/MarketTickerTape';
import { NotificationSettings } from '@/components/notifications/NotificationSettings';
import { INITIAL_EMPTY_RATES, DEFAULT_NOTIFICATION_CONFIG } from '@/lib/constants';
import { BullionOverview, MetalType } from '@/types/bullion';
import {
  formatINR,
  formatChangeDelta,
  formatPercentage,
  formatISTTimestamp,
} from '@/lib/utils/formatters';
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  AlertTriangle,
  ArrowRight,
  Clock,
  Sparkles,
  Scale,
} from 'lucide-react';

export default function DashboardPage() {
  const [overview, setOverview] = useState<BullionOverview>({
    rates: INITIAL_EMPTY_RATES,
    hasData: false,
    lastSuccessfulSync: null,
    nextScheduledSync: '07:00 AM IST',
    marketStatus: 'awaiting_sync',
    providerName: 'GoldAPI.io',
    sourceNotice:
      'International Spot Prices Converted to INR (FOREX) — Not Official IBJA Domestic Physical Rates',
  });

  const [activeMetal, setActiveMetal] = useState<MetalType>('gold_24k');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);

  const fetchPrices = useCallback(async (isManualRefresh: boolean = false) => {
    if (isManualRefresh) {
      setIsRefreshing(true);
    }

    try {
      const url = isManualRefresh ? '/api/prices?refresh=true' : '/api/prices';
      const res = await fetch(url);
      const json = await res.json();

      if (json.overview) {
        setOverview(json.overview);
      }

      if (isManualRefresh) {
        setCooldownRemaining(60);
      }
    } catch (err) {
      console.error('Failed to fetch bullion rates:', err);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchPrices(false);
  }, [fetchPrices]);

  useEffect(() => {
    if (cooldownRemaining <= 0) return;

    const timer = setInterval(() => {
      setCooldownRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [cooldownRemaining]);

  const handleManualRefresh = async () => {
    if (cooldownRemaining > 0 || isRefreshing) return;
    await fetchPrices(true);
  };

  const spotlightRate = overview.rates[activeMetal];
  const isSpotlightPositive = (spotlightRate.changeAmount ?? 0) >= 0;

  const goldSilverRatio =
    overview.rates.gold_24k.price && overview.rates.silver.price
      ? (
          overview.rates.gold_24k.price /
          10 /
          (overview.rates.silver.price / 1000)
        ).toFixed(2)
      : '—';

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* 1. Continuous Evergreen Pine Ticker Tape */}
      <div className="-mx-4 sm:-mx-6 lg:-mx-8 -mt-6 sm:-mt-8">
        <MarketTickerTape overview={overview} />
      </div>

      {/* Stale warning if API ever degrades */}
      {overview.isStale && (
        <div className="rounded-full bg-amber-100/80 border border-amber-300/80 px-5 py-2.5 flex items-center gap-3 text-xs text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
          <div>
            <span className="font-semibold">Stale Snapshot: </span>
            {overview.staleReason || 'Serving last verified market snapshot.'}
          </div>
        </div>
      )}

      {/* 2. SCULPTURAL STARTUP HERO + VAULT ARCH 3D PEDESTAL */}
      <section id="desk" className="scroll-mt-24 pt-2 sm:pt-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left 7 Columns */}
          <div className="lg:col-span-7 space-y-7">
            {/* Soft Luminous Startup Pill */}
            <div className="inline-flex flex-wrap items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-sage-50/85 backdrop-blur-md border border-sage-300/80 shadow-xs text-xs">
              <span className="inline-flex items-center gap-1.5 text-jade-700 font-semibold">
                <span className="w-2 h-2 rounded-full bg-jade-500 animate-pulse" />
                Live Spot Feed
              </span>
              <span className="text-sage-400">•</span>
              <span className="font-mono text-[11px] text-pine-600">
                XAU/INR &amp; XAG/INR via GoldAPI.io
              </span>
            </div>

            <div className="space-y-4">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.55rem] font-bold tracking-tight text-pine-950 leading-[1.06]">
                Precision Bullion,{' '}
                <span className="jade-gradient-text">Delivered at 7 AM.</span>
              </h1>
              <p className="text-sm sm:text-base text-pine-600 max-w-xl leading-relaxed">
                Real-time Indian wholesale gold (24K, 22K per 10g) and fine silver (1kg) spot intelligence — built with 3D specimen inspection, live valuation math, and exact 07:00 AM IST Telegram broadcasts.
              </p>
            </div>

            {/* Dynamic-Island Style Floating Live Spot Capsule (Signature Non-Boxy Element!) */}
            <div className="rounded-[28px] bg-gradient-to-r from-[#11241E] via-[#163028] to-[#11241E] text-sage-50 p-5 sm:p-6 shadow-[0_24px_54px_-18px_rgba(12,26,21,0.45)] border border-sage-300/20 relative overflow-hidden">
              <div className="absolute -top-12 right-8 w-44 h-44 rounded-full bg-jade-400/15 blur-3xl pointer-events-none" />

              {/* Top Pill Switcher + Refresh */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-sage-200/10">
                <div className="inline-flex items-center gap-1 bg-sage-50/10 p-1 rounded-full text-xs font-mono">
                  {(['gold_24k', 'gold_22k', 'silver'] as MetalType[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => setActiveMetal(m)}
                      className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                        activeMetal === m
                          ? 'bg-gold-300 text-pine-950 font-bold shadow-sm'
                          : 'text-sage-200 hover:text-white'
                      }`}
                    >
                      {m === 'gold_24k' ? '24K · 10g' : m === 'gold_22k' ? '22K · 10g' : 'Silver · 1kg'}
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleManualRefresh}
                  disabled={isRefreshing || cooldownRemaining > 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sage-50/10 hover:bg-sage-50/20 text-[11px] font-mono text-sage-200 transition-all cursor-pointer disabled:opacity-45"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span>{cooldownRemaining > 0 ? `${cooldownRemaining}s` : 'Refresh'}</span>
                </button>
              </div>

              {/* Monumental Price + Delta Row */}
              <div className="relative z-10 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <div className="text-[11px] font-mono text-sage-300/80 flex items-center gap-1.5 mb-1">
                    <Sparkles className="w-3 h-3 text-gold-300" />
                    <span>{spotlightRate.metalName}</span>
                  </div>
                  <div className="flex items-baseline gap-2.5">
                    <span
                      className={`font-mono text-4xl sm:text-5xl font-bold tracking-tight tabular-numbers ${
                        activeMetal === 'silver' ? 'text-sage-50' : 'satin-gold-text'
                      }`}
                    >
                      {spotlightRate.price ? formatINR(spotlightRate.price) : 'Syncing...'}
                    </span>
                    <span className="text-xs font-mono text-sage-300 uppercase">INR</span>
                  </div>
                </div>

                <div className="flex flex-col sm:items-end gap-1.5">
                  {spotlightRate.price !== null && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold ${
                        isSpotlightPositive
                          ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                          : 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                      }`}
                    >
                      {isSpotlightPositive ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5" />
                      )}
                      {formatChangeDelta(spotlightRate.changeAmount)} (
                      {formatPercentage(spotlightRate.changePercentage)})
                    </span>
                  )}
                  <span className="text-[11px] font-mono text-sage-300/75">
                    Prior Close:{' '}
                    <strong className="text-sage-100">
                      {spotlightRate.previousClose
                        ? formatINR(spotlightRate.previousClose)
                        : '—'}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Action Pills + Compact Telemetry */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#calculator"
                  className="inline-flex items-center gap-2 bg-pine-900 hover:bg-pine-800 text-sage-50 text-xs sm:text-sm font-semibold px-5 py-3 rounded-full transition-all shadow-md shadow-pine-950/15"
                >
                  <span>Valuation Studio</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#trajectory"
                  className="inline-flex items-center gap-2 bg-sage-50/85 hover:bg-sage-50 text-pine-900 border border-sage-300 text-xs sm:text-sm font-semibold px-5 py-3 rounded-full transition-all"
                >
                  <span>View Session Curve</span>
                </a>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-mono text-pine-600">
                <span className="inline-flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5 text-jade-600" />
                  Au/Ag: <strong className="text-pine-950">{goldSilverRatio}x</strong>
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-jade-600" />
                  {overview.lastSuccessfulSync
                    ? formatISTTimestamp(overview.lastSuccessfulSync)
                    : 'Live'}
                </span>
              </div>
            </div>
          </div>

          {/* Right 5 Columns: Sculptural Vault Arch 3D Pedestal with Floating Depth Chips */}
          <div className="lg:col-span-5">
            <BullionVaultCanvas
              activeMetal={activeMetal}
              activePrice={spotlightRate.price}
              onMetalChange={(m) => setActiveMetal(m)}
            />
          </div>
        </div>
      </section>

      {/* 3. ELEVATED SPARKLINE CAPSULE RIBBONS (Interactive, Tactile, Zero Box Grid!) */}
      <section id="quotes" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-jade-700 font-semibold">
              <span className="w-4 h-px bg-jade-600" />
              <span>Live Benchmark Desk</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-pine-950 tracking-tight mt-1">
              Standardized Wholesale Quotes
            </h2>
          </div>
          <p className="text-xs text-pine-600">
            Click any bullion ribbon to inspect its 3D specimen above.
          </p>
        </div>

        <PriceOverview
          rates={overview.rates}
          activeMetal={activeMetal}
          onSelectMetal={(m) => setActiveMetal(m)}
        />
      </section>

      {/* 4. SCULPTED ROUNDED-40PX EVERGREEN PINE AURORA ISLAND (Spot Trajectory) */}
      <section id="trajectory" className="scroll-mt-24">
        <HistoricalChart overview={overview} />
      </section>

      {/* 5. INTERACTIVE SLIDER VALUATION STUDIO */}
      <section id="calculator" className="scroll-mt-24">
        <BullionCalculator overview={overview} />
      </section>

      {/* 6. TELEGRAM BROADCAST DESK + REALISTIC CHAT PHONE FRAME */}
      <section id="alerts" className="scroll-mt-24">
        <NotificationSettings config={DEFAULT_NOTIFICATION_CONFIG} />
      </section>

      {/* 7. CLEAN EDITORIAL MARKET DISCLOSURE */}
      <section>
        <BenchmarkExplainer />
      </section>
    </div>
  );
}
