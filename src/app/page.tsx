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
import { ArrowRight, CheckCircle2, ShieldCheck, Clock } from 'lucide-react';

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

  const [active3dMetal, setActive3dMetal] = useState<MetalType>('gold_24k');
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

  return (
    <div className="space-y-14">
      {/* 1. Continuous Bullion Ticker Ribbon */}
      <div className="-mx-4 sm:-mx-6 lg:-mx-8 -mt-8 sm:-mt-10">
        <MarketTickerTape overview={overview} />
      </div>

      {/* 2. Editorial Startup Hero + 3D Assay Vault Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center pt-2 sm:pt-6">
        {/* Left Editorial Pitch */}
        <div className="lg:col-span-6 space-y-7">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-bronze-100/90 border border-bronze-200/80 text-bronze-700 text-xs font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-bronze-500" />
            <span>International Spot Bullion Benchmarked in INR</span>
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight text-obsidian-950 leading-[1.08]">
            Track &amp; verify
            <br />
            daily bullion rates,
            <br />
            <span className="italic font-normal text-bronze-500">effortlessly.</span>
          </h1>

          <p className="text-obsidian-600 text-base sm:text-[17px] leading-relaxed max-w-xl">
            AurumAlert brings live India wholesale gold (24K, 22K per 10g) and fine silver (1kg) spot feeds into one calm terminal — complete with 3D specimen inspection, portfolio valuation, and exact 07:00 AM IST Telegram group alerts.
          </p>

          {/* Primary CTA Pair */}
          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <a
              href="#quotes"
              className="inline-flex items-center gap-2 bg-obsidian-950 hover:bg-obsidian-800 text-alabaster-50 text-sm font-semibold px-6 py-3.5 rounded-xl transition-all shadow-sm"
            >
              <span>Inspect live quotes</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="#calculator"
              className="inline-flex items-center gap-2 bg-white hover:bg-alabaster-100 text-obsidian-900 border border-alabaster-300 text-sm font-semibold px-6 py-3.5 rounded-xl transition-all shadow-xs"
            >
              <span>Open valuation calculator</span>
            </a>
          </div>

          {/* Calm Trust Micro-Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-alabaster-300/80 text-xs text-obsidian-600">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-bronze-500 shrink-0" />
              <span>Real-time GoldAPI.io XAU &amp; XAG spot feed</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-bronze-500 shrink-0" />
              <span>Punctual 07:00 AM IST Telegram broadcast</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-bronze-500 shrink-0" />
              <span>Quota-safe 30-min caching • Zero mock prices</span>
            </div>
          </div>
        </div>

        {/* Right: Elevated White Gallery Card with 3D WebGL Specimen */}
        <div className="lg:col-span-6">
          <BullionVaultCanvas
            activeMetal={active3dMetal}
            onMetalChange={(m) => setActive3dMetal(m)}
          />
        </div>
      </section>

      {/* 3. Live Feed Status & Manual Refresh Bar */}
      <section>
        <StatusBanner
          overview={overview}
          onRefresh={handleManualRefresh}
          isRefreshing={isRefreshing}
          cooldownRemaining={cooldownRemaining}
        />
      </section>

      {/* 4. Live Benchmark Quotes Grid */}
      <section id="quotes" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-bronze-500 mb-1">
              Spot Market Desk
            </div>
            <h2 className="font-serif text-3xl font-bold text-obsidian-950 tracking-tight">
              Live Benchmark Quotes
            </h2>
            <p className="text-sm text-obsidian-600 mt-1">
              Standardized wholesale international spot prices converted to INR via live Forex rates.
            </p>
          </div>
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

      {/* 8. Automated Telegram Broadcast Desk */}
      <section id="alerts" className="scroll-mt-24">
        <NotificationSettings config={DEFAULT_NOTIFICATION_CONFIG} />
      </section>
    </div>
  );
}
