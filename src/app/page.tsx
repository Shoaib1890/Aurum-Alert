'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { StatusBanner } from '@/components/dashboard/StatusBanner';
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
  ArrowUpRight,
  Radio,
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
  const secondaryMetals = (['gold_24k', 'gold_22k', 'silver'] as MetalType[]).filter(
    (m) => m !== activeMetal
  );

  const goldSilverRatio =
    overview.rates.gold_24k.price && overview.rates.silver.price
      ? (
          overview.rates.gold_24k.price /
          10 /
          (overview.rates.silver.price / 1000)
        ).toFixed(2)
      : '—';

  return (
    <div className="space-y-10">
      {/* 1. Continuous Midnight Navy Ticker Tape */}
      <div className="-mx-4 sm:-mx-6 lg:-mx-8 -mt-6 sm:-mt-8">
        <MarketTickerTape overview={overview} />
      </div>

      {/* 2. FinTech Command Title & Asymmetric Bento Hero */}
      <section id="desk" className="space-y-6 scroll-mt-24">
        {/* Compact FinTech Command Bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/85 border border-glacier-300/80 text-cobalt-700 text-[11px] font-mono font-semibold shadow-xs">
              <Radio className="w-3.5 h-3.5 text-cobalt-600" />
              <span>LIVE FOREX • XAU/INR &amp; XAG/INR</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-navy-950 leading-[1.1]">
              Indian Bullion{' '}
              <span className="cobalt-gradient-text">Spot Command Desk</span>
            </h1>
          </div>

          <p className="text-sm text-navy-600 max-w-md md:text-right leading-relaxed">
            Real-time 24K &amp; 22K Gold (10g) and Fine Silver (1kg) spot rates in INR, paired with 3D WebGL inspection and exact 07:00 AM IST Telegram broadcasts.
          </p>
        </div>

        {/* 12-Column Asymmetric Bento Grid (All Live Rates + 3D Specimen Above the Fold!) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left 7 Columns: Midnight Navy Flagship Spotlight + 2 Secondary Live Tiles */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {/* Flagship Midnight Navy Spotlight Card */}
            <div className="navy-panel rounded-3xl p-6 sm:p-7 text-white relative overflow-hidden flex-1 flex flex-col justify-between">
              {/* Flowing radial cobalt & gold aura inside navy card */}
              <div className="absolute -top-20 -right-16 w-72 h-72 rounded-full bg-cobalt-500/20 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-gold-400/10 blur-3xl pointer-events-none" />

              <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-cobalt-300 mb-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-gold-300" />
                    <span>Active Spot Benchmark • {spotlightRate.unit === '10g' ? 'Per 10 Grams' : 'Per 1 Kilogram'}</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    {spotlightRate.metalName}
                  </h2>
                  <p className="text-xs text-glacier-300/80 mt-0.5">{spotlightRate.purity}</p>
                </div>

                {/* Quick Metal Pills */}
                <div className="inline-flex rounded-xl bg-white/10 backdrop-blur-md p-1 border border-white/10 text-xs font-medium">
                  {(['gold_24k', 'gold_22k', 'silver'] as MetalType[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => setActiveMetal(m)}
                      className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                        activeMetal === m
                          ? 'bg-cobalt-500 text-white shadow-sm'
                          : 'text-glacier-200 hover:text-white'
                      }`}
                    >
                      {m === 'gold_24k' ? '24K' : m === 'gold_22k' ? '22K' : 'Silver'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Massive Live Tabular Price */}
              <div className="relative z-10 my-6">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span
                    className={`text-4xl sm:text-5xl font-bold font-mono tracking-tight tabular-numbers ${
                      activeMetal === 'silver' ? 'text-white' : 'gold-shimmer-text'
                    }`}
                  >
                    {spotlightRate.price ? formatINR(spotlightRate.price) : 'Syncing...'}
                  </span>
                  <span className="text-xs font-mono font-semibold text-glacier-300 uppercase">
                    INR / {spotlightRate.unit}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 mt-3">
                  {spotlightRate.price !== null && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono font-semibold ${
                        isSpotlightPositive
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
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

                  <span className="text-xs font-mono text-glacier-300/80">
                    Prior Close:{' '}
                    <strong className="text-white">
                      {spotlightRate.previousClose
                        ? formatINR(spotlightRate.previousClose)
                        : '—'}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Bottom Telemetry Row inside Spotlight */}
              <div className="relative z-10 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-glacier-300/80">
                <span className="flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-cobalt-400" />
                  <span>Gold/Silver Ratio: <strong className="text-white">{goldSilverRatio}x</strong></span>
                </span>
                <span>
                  Tick:{' '}
                  {spotlightRate.tradingDate
                    ? formatISTTimestamp(spotlightRate.tradingDate)
                    : 'Live'}
                </span>
              </div>
            </div>

            {/* Bottom Row: 2 Interactive Secondary Metal Bento Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {secondaryMetals.map((metalKey) => {
                const rate = overview.rates[metalKey];
                const isUp = (rate.changeAmount ?? 0) >= 0;
                return (
                  <button
                    key={metalKey}
                    onClick={() => setActiveMetal(metalKey)}
                    className="bento-card rounded-2xl p-4 sm:p-5 text-left group cursor-pointer flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-navy-600 group-hover:text-cobalt-700 transition-colors">
                        {rate.metalName} ({rate.unit})
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-navy-400 group-hover:text-cobalt-600 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-2xl font-bold font-mono text-navy-950 tabular-numbers">
                        {rate.price ? formatINR(rate.price) : '—'}
                      </span>
                      {rate.price !== null && (
                        <span
                          className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md ${
                            isUp
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                              : 'bg-rose-50 text-rose-700 border border-rose-200/80'
                          }`}
                        >
                          {formatPercentage(rate.changePercentage)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right 5 Columns: Interactive 3D WebGL Vault Specimen */}
          <div className="lg:col-span-5">
            <BullionVaultCanvas
              activeMetal={activeMetal}
              onMetalChange={(m) => setActiveMetal(m)}
            />
          </div>
        </div>
      </section>

      {/* 3. Live Feed Telemetry & Manual Refresh Strip */}
      <section>
        <StatusBanner
          overview={overview}
          onRefresh={handleManualRefresh}
          isRefreshing={isRefreshing}
          cooldownRemaining={cooldownRemaining}
        />
      </section>

      {/* 4. Full Benchmark Quotes Breakdown */}
      <section id="quotes" className="space-y-5 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono font-semibold uppercase tracking-widest text-cobalt-600 mb-1">
              Full Market Breakdown
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-950 tracking-tight">
              Live Benchmark Quotes
            </h2>
          </div>
          <p className="text-xs text-navy-500">
            Standardized wholesale spot prices converted to INR via live Forex rates.
          </p>
        </div>

        <PriceOverview rates={overview.rates} />
      </section>

      {/* 5. Interactive Bullion Valuation Calculator */}
      <section id="calculator" className="scroll-mt-24">
        <BullionCalculator overview={overview} />
      </section>

      {/* 6. Historical Trajectory Chart */}
      <section id="trajectory" className="scroll-mt-24">
        <HistoricalChart />
      </section>

      {/* 7. Regulatory Disclosure Banner */}
      <section>
        <BenchmarkExplainer />
      </section>

      {/* 8. Automated 07:00 AM IST Telegram Desk */}
      <section id="alerts" className="scroll-mt-24">
        <NotificationSettings config={DEFAULT_NOTIFICATION_CONFIG} />
      </section>
    </div>
  );
}
