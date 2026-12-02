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
        <div className="border-l-2 border-amber-600 bg-amber-100/60 px-4 py-3 flex items-start gap-3 text-xs text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Stale Market Snapshot: </span>
            {overview.staleReason || 'Serving last verified market snapshot.'}
          </div>
        </div>
      )}

      {/* 2. OPEN-CANVAS ARCHITECTURAL HERO + VAULT ARCH 3D PEDESTAL (Zero Box-Box!) */}
      <section id="desk" className="scroll-mt-24 pt-1 sm:pt-3">
        {/* Top Architectural Hairline Metadata Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-pine-800/15 text-[11px] font-mono text-pine-600">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-jade-700 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-jade-500 animate-pulse" />
              01 / LIVE FOREX SPOT
            </span>
            <span className="hidden sm:inline text-sage-400">|</span>
            <span className="hidden sm:inline">GoldAPI.io • XAU/INR &amp; XAG/INR</span>
          </div>

          <div className="flex items-center gap-4">
            {overview.cacheInfo?.isCached && (
              <span className="hidden md:inline-flex items-center gap-1 text-pine-600">
                <Clock className="w-3 h-3 text-jade-600" />
                Cached {Math.floor(overview.cacheInfo.cacheAgeSeconds / 60)}m ago
              </span>
            )}
            <span>
              Sync:{' '}
              <strong className="text-pine-900">
                {overview.lastSuccessfulSync
                  ? formatISTTimestamp(overview.lastSuccessfulSync)
                  : 'Pending'}
              </strong>
            </span>
            <button
              onClick={handleManualRefresh}
              disabled={isRefreshing || cooldownRemaining > 0}
              className="inline-flex items-center gap-1.5 text-pine-950 hover:text-jade-700 font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{cooldownRemaining > 0 ? `${cooldownRemaining}s` : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Main Open-Canvas Split: Typographic Spot Spotlight Left + Vault Arch 3D Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center pt-8 sm:pt-10">
          {/* Left 7 Columns: Pure Open Canvas Typographic Authority */}
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-3">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-tight text-pine-950 leading-[1.06]">
                Indian Bullion{' '}
                <span className="jade-gradient-text">Spot Desk</span>
              </h1>
              <p className="text-sm sm:text-base text-pine-600 max-w-xl leading-relaxed">
                Live wholesale gold (24K, 22K per 10g) and fine silver (1kg) spot rates in INR, paired with 3D specimen inspection and exact 07:00 AM IST Telegram broadcasts.
              </p>
            </div>

            {/* Monumental Open-Canvas Live Quote Readout (Zero Card Box!) */}
            <div className="py-6 border-y border-pine-800/15 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-pine-600 uppercase tracking-wider">
                <span>
                  {spotlightRate.metalName} •{' '}
                  {spotlightRate.unit === '10g' ? 'Per 10 Grams' : 'Per 1 Kilogram'}
                </span>
                <span>Au/Ag Ratio: {goldSilverRatio}x</span>
              </div>

              <div className="flex flex-wrap items-baseline gap-4">
                <span className="font-mono text-5xl sm:text-6xl font-bold tracking-tight text-pine-950 tabular-numbers">
                  {spotlightRate.price ? formatINR(spotlightRate.price) : 'Syncing...'}
                </span>
                <span className="text-sm font-mono font-semibold text-pine-500">INR</span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                {spotlightRate.price !== null && (
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold ${
                      isSpotlightPositive ? 'text-jade-700' : 'text-rose-800'
                    }`}
                  >
                    {isSpotlightPositive ? (
                      <TrendingUp className="w-4 h-4" />
                    ) : (
                      <TrendingDown className="w-4 h-4" />
                    )}
                    {formatChangeDelta(spotlightRate.changeAmount)} (
                    {formatPercentage(spotlightRate.changePercentage)})
                  </span>
                )}
                <span className="text-sage-400">•</span>
                <span className="text-pine-600">
                  Prior Close:{' '}
                  <strong className="text-pine-900">
                    {spotlightRate.previousClose
                      ? formatINR(spotlightRate.previousClose)
                      : '—'}
                  </strong>
                </span>
              </div>
            </div>

            {/* Interactive 3-Column Open Hairline Metal Switcher (Zero Boxes!) */}
            <div className="grid grid-cols-3 divide-x divide-pine-800/15">
              {(['gold_24k', 'gold_22k', 'silver'] as MetalType[]).map((metalKey) => {
                const rate = overview.rates[metalKey];
                const isSelected = activeMetal === metalKey;
                const isUp = (rate.changeAmount ?? 0) >= 0;

                return (
                  <button
                    key={metalKey}
                    onClick={() => setActiveMetal(metalKey)}
                    className={`text-left px-3 first:pl-0 last:pr-0 pb-3 transition-all cursor-pointer border-b-2 ${
                      isSelected
                        ? 'border-pine-900'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div className="text-[11px] font-mono uppercase tracking-wider text-pine-600">
                      {metalKey === 'gold_24k'
                        ? '24K · 10g'
                        : metalKey === 'gold_22k'
                        ? '22K · 10g'
                        : 'Silver · 1kg'}
                    </div>
                    <div className="text-lg sm:text-xl font-bold font-mono text-pine-950 tabular-numbers mt-1">
                      {rate.price ? formatINR(rate.price) : '—'}
                    </div>
                    {rate.price !== null && (
                      <div
                        className={`text-[11px] font-mono font-medium mt-0.5 ${
                          isUp ? 'text-jade-700' : 'text-rose-800'
                        }`}
                      >
                        {formatPercentage(rate.changePercentage)}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Clean Action Links */}
            <div className="flex flex-wrap items-center gap-6 pt-1 text-sm font-semibold">
              <a
                href="#calculator"
                className="inline-flex items-center gap-2 text-pine-950 hover:text-jade-700 border-b-2 border-pine-950 hover:border-jade-700 pb-1 transition-colors"
              >
                <span>Open Valuation Ledger</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#alerts"
                className="inline-flex items-center gap-2 text-pine-600 hover:text-pine-950 pb-1 transition-colors"
              >
                <span>Configure 07:00 AM Telegram</span>
              </a>
            </div>
          </div>

          {/* Right 5 Columns: Sculptural Vault Arch 3D Pedestal */}
          <div className="lg:col-span-5">
            <BullionVaultCanvas
              activeMetal={activeMetal}
              onMetalChange={(m) => setActiveMetal(m)}
            />
          </div>
        </div>
      </section>

      {/* 3. OPEN HAIRLINE BULLION EXCHANGE BOARD (Replaces 3 Repetitive Boxes!) */}
      <section id="quotes" className="scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-5 border-b border-pine-900/20">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-jade-700 font-semibold">
              02 / Bullion Exchange Board
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-pine-950 tracking-tight mt-1">
              Standardized Spot Benchmarks
            </h2>
          </div>
          <p className="text-xs font-mono text-pine-600">
            Ex-Duty &amp; GST • Converted via Live Interbank FOREX
          </p>
        </div>

        <PriceOverview rates={overview.rates} />
      </section>

      {/* 4. FULL-BLEED EDGE-TO-EDGE EVERGREEN PINE TRAJECTORY BAND (Zero Box!) */}
      <section
        id="trajectory"
        className="scroll-mt-24 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-14 sm:py-16 bg-gradient-to-br from-[#10211B] via-[#152C24] to-[#0D1B16] text-sage-50 border-y border-pine-800/60"
      >
        <div className="max-w-7xl mx-auto">
          <HistoricalChart />
        </div>
      </section>

      {/* 5. OPEN-CANVAS SWISS VALUATION LEDGER (Underline Inputs, Zero Boxes!) */}
      <section id="calculator" className="scroll-mt-24">
        <BullionCalculator overview={overview} />
      </section>

      {/* 6. OPEN SPLIT TELEGRAM BROADCAST DESK + SINGLE FLOATING MESSAGE PREVIEW */}
      <section id="alerts" className="scroll-mt-24 pt-12 border-t border-pine-900/15">
        <NotificationSettings config={DEFAULT_NOTIFICATION_CONFIG} />
      </section>

      {/* 7. MINIMAL HAIRLINE REGULATORY DISCLOSURE */}
      <section>
        <BenchmarkExplainer />
      </section>
    </div>
  );
}
