'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { HistoricalChart } from '@/components/dashboard/HistoricalChart';
import { BullionVaultCanvas } from '@/components/3d/BullionVaultCanvas';
import { BullionCalculator } from '@/components/dashboard/BullionCalculator';
import { BullionNewsPanel } from '@/components/dashboard/BullionNewsPanel';
import { MyVaultPanel } from '@/components/dashboard/MyVaultPanel';
import { ShareRateCardButton } from '@/components/dashboard/ShareRateCardButton';
import { NotificationSettings } from '@/components/notifications/NotificationSettings';
import { VoltaAiAssistant } from '@/components/ai/VoltaAiAssistant';
import { INITIAL_EMPTY_RATES, DEFAULT_NOTIFICATION_CONFIG } from '@/lib/constants';
import { BullionOverview, MetalType, PriceDisplayMode } from '@/types/bullion';
import {
  formatINR,
  formatChangeDelta,
  formatPercentage,
  formatISTTimestamp,
} from '@/lib/utils/formatters';
import {
  LayoutDashboard,
  Box,
  Calculator,
  Wallet,
  Newspaper,
  Send,
  Coins,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Clock,
  Scale,
  ShieldCheck,
  ArrowUpRight,
} from 'lucide-react';

type WorkspaceView = 'desk' | 'vault' | 'calculator' | 'portfolio' | 'news' | 'telegram';

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'desk',
    label: 'Market Desk',
    shortLabel: 'Desk',
    icon: <LayoutDashboard className="w-4 h-4" />,
  },
  {
    id: 'portfolio',
    label: 'My Vault (P&L)',
    shortLabel: 'My Vault',
    icon: <Wallet className="w-4 h-4" />,
  },
  {
    id: 'news',
    label: 'Market News',
    shortLabel: 'News',
    icon: <Newspaper className="w-4 h-4" />,
  },
  {
    id: 'vault',
    label: '3D Assay Vault',
    shortLabel: '3D Vault',
    icon: <Box className="w-4 h-4" />,
  },
  {
    id: 'calculator',
    label: 'Valuation Studio',
    shortLabel: 'Valuation',
    icon: <Calculator className="w-4 h-4" />,
  },
  {
    id: 'telegram',
    label: 'Telegram Desk',
    shortLabel: 'Telegram',
    icon: <Send className="w-4 h-4" />,
  },
];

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

  const [activeView, setActiveView] = useState<WorkspaceView>('desk');
  const [activeMetal, setActiveMetal] = useState<MetalType>('gold_24k');
  const [priceMode, setPriceMode] = useState<PriceDisplayMode>('india_gst');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);
  const [currentTimeIST, setCurrentTimeIST] = useState<string>('');
  const [vaultCount, setVaultCount] = useState<number>(0);

  // Deep-link support for Web Push notification clicks (/?view=news) and SW postMessage
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const validViews: WorkspaceView[] = [
      'desk',
      'vault',
      'calculator',
      'portfolio',
      'news',
      'telegram',
    ];
    if (viewParam && validViews.includes(viewParam as WorkspaceView)) {
      setActiveView(viewParam as WorkspaceView);
    }

    if ('serviceWorker' in navigator) {
      const handleSwMessage = (event: MessageEvent) => {
        if (event.data?.type === 'VOLTA_PUSH_NAVIGATE') {
          setActiveView('news');
        }
      };
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
      return () => {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      };
    }
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('aurum_alert_personal_vault_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setVaultCount(parsed.length);
      }
    } catch {
      // ignore
    }
  }, []);

  // Quick Valuation Ticket State (Right Action Panel on Market Desk)
  const [quickQty, setQuickQty] = useState<number>(10);
  const [quickUnit, setQuickUnit] = useState<'grams' | 'tola' | 'kilo'>('grams');

  // Live IST Clock
  useEffect(() => {
    const updateClock = () => {
      const formatted = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(new Date());
      setCurrentTimeIST(formatted + ' IST');
    };
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, []);

  // Fetch prices from server API route
  const fetchPrices = useCallback(async (isManualRefresh: boolean = false) => {
    if (isManualRefresh) setIsRefreshing(true);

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

  // Compute display price according to selected India Retail (+3% GST) / IBJA Ex-GST / Global Spot mode
  const getDisplayRate = useCallback(
    (metal: MetalType) => {
      const rate = overview.rates[metal];
      const basePrice = rate.price;
      const basePrev = rate.previousClose;
      const isIbja = overview.pricingBasis?.basis === 'ibja_india';
      const globalSpot = overview.pricingBasis?.globalSpot[metal] ?? null;

      if (basePrice === null) {
        return {
          price: null as number | null,
          previousClose: null as number | null,
          changeAmount: null as number | null,
          changePercentage: rate.changePercentage,
          baseExGst: null as number | null,
          gstAmount: null as number | null,
        };
      }

      if (priceMode === 'global_spot' && globalSpot) {
        const pct = rate.changePercentage ?? 0;
        const prev = pct !== 0 ? Math.round(globalSpot / (1 + pct / 100)) : globalSpot;
        return {
          price: globalSpot,
          previousClose: prev,
          changeAmount: globalSpot - prev,
          changePercentage: rate.changePercentage,
          baseExGst: globalSpot,
          gstAmount: 0,
        };
      }

      if (priceMode === 'india_gst') {
        const retailPrice = Math.round(basePrice * 1.03);
        const retailPrev = basePrev !== null ? Math.round(basePrev * 1.03) : null;
        return {
          price: retailPrice,
          previousClose: retailPrev,
          changeAmount: retailPrev !== null ? retailPrice - retailPrev : rate.changeAmount,
          changePercentage: rate.changePercentage,
          baseExGst: basePrice,
          gstAmount: retailPrice - basePrice,
        };
      }

      return {
        price: basePrice,
        previousClose: basePrev,
        changeAmount: rate.changeAmount,
        changePercentage: rate.changePercentage,
        baseExGst: basePrice,
        gstAmount: 0,
        isIbja,
      };
    },
    [overview, priceMode]
  );

  const activeRate = overview.rates[activeMetal];
  const activeDisplay = getDisplayRate(activeMetal);
  const isPositive = (activeDisplay.changeAmount ?? 0) >= 0;
  const isIbjaActive = overview.pricingBasis?.basis === 'ibja_india';

  const goldSilverRatio =
    overview.rates.gold_24k.price && overview.rates.silver.price
      ? (
          overview.rates.gold_24k.price /
          10 /
          (overview.rates.silver.price / 1000)
        ).toFixed(2)
      : '—';

  // Quick Valuation Ticket Math (follows active priceMode)
  const quickGrams =
    quickUnit === 'tola'
      ? quickQty * 11.6638
      : quickUnit === 'kilo'
      ? quickQty * 1000
      : quickQty;

  const activePerGram =
    activeMetal === 'gold_24k'
      ? (activeDisplay.price ?? 127245) / 10
      : activeMetal === 'gold_22k'
      ? (activeDisplay.price ?? 116557) / 10
      : (activeDisplay.price ?? 149556) / 1000;

  const quickEstimatedINR = Math.round(quickGrams * activePerGram);

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row">
      {/* ================================================================= */}
      {/* LEFT PERSISTENT EVERGREEN PINE SIDEBAR (Desktop App Rail)         */}
      {/* ================================================================= */}
      <aside className="hidden lg:flex lg:w-[276px] xl:w-[288px] shrink-0 bg-gradient-to-b from-[#11241E] via-[#0F201A] to-[#0B1713] text-sage-100 border-r border-pine-800/80 flex-col justify-between sticky top-0 h-screen overflow-y-auto">
        <div className="p-5 space-y-7">
          {/* Brand Identity + Live IST Clock */}
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-sage-200/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-gold-300 to-gold-500 flex items-center justify-center shadow-md shadow-black/25">
                <Coins className="w-5 h-5 text-pine-950" />
              </div>
              <div>
                <div className="font-display text-base font-bold tracking-tight text-sage-50 leading-none">
                  AurumAlert
                </div>
                <div className="text-[10px] font-mono text-sage-400 mt-1 tabular-numbers">
                  {currentTimeIST || 'Syncing IST...'}
                </div>
              </div>
            </div>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="Live Feed Active" />
          </div>

          {/* Primary App View Navigation */}
          <div className="space-y-1">
            <div className="px-3 pb-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-sage-400/80">
              Workspace
            </div>
            {NAV_ITEMS.map((item) => {
              const isCurrent = activeView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveView(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-sage-50/12 text-sage-50 font-semibold border border-sage-200/15 shadow-xs'
                      : 'text-sage-300 hover:bg-sage-50/6 hover:text-sage-50 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={isCurrent ? 'text-gold-300' : 'text-sage-400'}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'telegram' && (
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-jade-500/25 text-emerald-300">
                      7 AM
                    </span>
                  )}
                  {item.id === 'news' && (
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-gold-300/20 text-gold-200">
                      LIVE
                    </span>
                  )}
                  {item.id === 'portfolio' && vaultCount > 0 && (
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-sage-50/15 text-sage-100">
                      {vaultCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* LIVE WATCHLIST (Apple Stocks / Mercury Accounts style!) */}
          <div className="space-y-2">
            <div className="px-3 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-sage-400/80">
              <span>Live Watchlist</span>
              <span className="text-gold-200/80">INR</span>
            </div>

            <div className="space-y-1.5">
              {(['gold_24k', 'gold_22k', 'silver'] as MetalType[]).map((metalKey) => {
                const rate = overview.rates[metalKey];
                const disp = getDisplayRate(metalKey);
                const selected = activeMetal === metalKey;
                const up = (disp.changeAmount ?? 0) >= 0;

                return (
                  <button
                    key={metalKey}
                    onClick={() => setActiveMetal(metalKey)}
                    className={`w-full text-left px-3.5 py-3 rounded-2xl transition-all cursor-pointer border ${
                      selected
                        ? 'bg-pine-800/85 border-gold-300/40 shadow-md shadow-black/20'
                        : 'bg-sage-50/[0.03] hover:bg-sage-50/[0.08] border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-sage-50">
                        {metalKey === 'gold_24k'
                          ? '24K Gold'
                          : metalKey === 'gold_22k'
                          ? '22K Gold'
                          : 'Silver 999'}
                      </span>
                      <span className="text-[10px] font-mono text-sage-400 uppercase">
                        {rate.unit}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-2 mt-1.5">
                      <span
                        className={`font-mono text-sm font-bold tabular-numbers ${
                          selected ? 'text-gold-200' : 'text-sage-100'
                        }`}
                      >
                        {disp.price ? formatINR(disp.price) : '—'}
                      </span>
                      {disp.price !== null && (
                        <span
                          className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md ${
                            up
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {formatPercentage(disp.changePercentage)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Sidebar Telemetry + Sync Action */}
        <div className="p-4 m-4 mt-0 rounded-2xl bg-sage-50/[0.05] border border-sage-200/10 space-y-3">
          <div className="flex items-center justify-between text-[10px] font-mono text-sage-300">
            <span className="flex items-center gap-1.5 truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span className="truncate">{overview.providerName || 'Live Spot'}</span>
            </span>
            <span className="text-sage-400 shrink-0">
              {overview.cacheInfo?.isCached
                ? `${Math.floor(overview.cacheInfo.cacheAgeSeconds / 60)}m cache`
                : 'Live'}
            </span>
          </div>

          <button
            onClick={handleManualRefresh}
            disabled={isRefreshing || cooldownRemaining > 0}
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-gold-300 hover:bg-gold-200 text-pine-950 font-mono text-xs font-bold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>
              {cooldownRemaining > 0 ? `Cooldown ${cooldownRemaining}s` : 'Refresh Live Spot'}
            </span>
          </button>

          <div className="text-[10px] font-mono text-sage-400 text-center">
            Daily Alert: <span className="text-sage-200">07:00 AM IST</span> (DM + Group)
          </div>
        </div>
      </aside>

      {/* ================================================================= */}
      {/* MOBILE / TABLET COMPACT EVERGREEN TOP BAR (< lg)                  */}
      {/* ================================================================= */}
      <div className="lg:hidden sticky top-0 z-40 bg-pine-950 text-sage-100 border-b border-pine-800">
        <div className="px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-gold-300 to-gold-500 flex items-center justify-center">
              <Coins className="w-4 h-4 text-pine-950" />
            </div>
            <div>
              <div className="font-display text-sm font-bold text-sage-50 leading-none">
                AurumAlert
              </div>
              <div className="text-[10px] font-mono text-sage-400 mt-0.5">
                {currentTimeIST || 'IST Live'}
              </div>
            </div>
          </div>

          <button
            onClick={handleManualRefresh}
            disabled={isRefreshing || cooldownRemaining > 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gold-300 text-pine-950 font-mono text-[11px] font-bold disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{cooldownRemaining > 0 ? `${cooldownRemaining}s` : 'Refresh'}</span>
          </button>
        </div>

        {/* Mobile View Tabs */}
        <div className="px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium shrink-0 transition-all ${
                activeView === item.id
                  ? 'bg-jade-500 text-sage-50 font-semibold'
                  : 'bg-sage-50/10 text-sage-300'
              }`}
            >
              {item.icon}
              <span>{item.shortLabel}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ================================================================= */}
      {/* RIGHT MAIN FLUID PEACEFUL SAGE WORKSPACE                          */}
      {/* ================================================================= */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Slim Sticky Workspace Header Bar */}
        <header className="sticky top-0 lg:top-0 z-30 h-14 px-5 sm:px-8 bg-sage-100/75 backdrop-blur-xl border-b border-pine-900/12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs font-mono text-pine-600 truncate">
            <span className="text-jade-700 font-semibold uppercase tracking-wider">
              {activeView === 'desk'
                ? 'Market Desk'
                : activeView === 'portfolio'
                ? 'My Vault'
                : activeView === 'news'
                ? 'Market News'
                : activeView === 'vault'
                ? '3D Assay Vault'
                : activeView === 'calculator'
                ? 'Valuation Studio'
                : 'Telegram Desk'}
            </span>
            <span className="text-sage-400">/</span>
            <span className="text-pine-950 font-semibold truncate">
              {activeRate.metalName} ({activeRate.unit})
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono text-pine-700">
              <Scale className="w-3.5 h-3.5 text-jade-600" />
              <span>Au/Ag {goldSilverRatio}x</span>
            </div>

            <span className="hidden md:inline text-sage-400">|</span>

            <div className="hidden md:flex items-center gap-1.5 text-[11px] font-mono text-pine-600">
              <Clock className="w-3.5 h-3.5 text-jade-600" />
              <span>
                {overview.lastSuccessfulSync
                  ? formatISTTimestamp(overview.lastSuccessfulSync)
                  : 'Syncing...'}
              </span>
            </div>

            <ShareRateCardButton overview={overview} />

            <button
              onClick={() => setActiveView('telegram')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-pine-900 hover:bg-pine-800 text-sage-50 text-[11px] font-semibold transition-all cursor-pointer"
            >
              <Send className="w-3 h-3 text-gold-200" />
              <span className="hidden sm:inline">07:00 AM Alerts</span>
              <span className="sm:hidden">Alerts</span>
            </button>
          </div>
        </header>

        {/* Stale Banner (only when API fails) */}
        {overview.isStale && (
          <div className="mx-5 sm:mx-8 mt-4 rounded-xl bg-amber-100/80 border border-amber-300/80 px-4 py-2.5 flex items-center gap-2.5 text-xs text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>Stale Snapshot:</strong>{' '}
              {overview.staleReason || 'Serving last verified market snapshot.'}
            </span>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="flex-1 px-5 sm:px-8 py-6 sm:py-8 max-w-[1440px] w-full mx-auto">
          {/* =============================================================== */}
          {/* VIEW 1: MARKET DESK (Robinhood × Apple Stocks × Mercury Split) */}
          {/* =============================================================== */}
          {activeView === 'desk' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              {/* LEFT / CENTER 8 COLUMNS: Monumental Price + Interactive Chart + Market Strip */}
              <div className="xl:col-span-8 space-y-6">
                {/* Mobile Metal Switcher (since left sidebar is hidden on mobile) */}
                <div className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1">
                  {(['gold_24k', 'gold_22k', 'silver'] as MetalType[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => setActiveMetal(m)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-mono font-semibold shrink-0 transition-all ${
                        activeMetal === m
                          ? 'bg-pine-900 text-gold-200'
                          : 'bg-sage-50/80 text-pine-700 border border-sage-300'
                      }`}
                    >
                      {m === 'gold_24k' ? '24K · 10g' : m === 'gold_22k' ? '22K · 10g' : 'Silver · 1kg'}
                    </button>
                  ))}
                </div>

                {/* Live Quote Hero Readout + Transparent Pricing Basis Switcher */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-jade-700 font-semibold">
                        {activeMetal === 'silver' ? 'XAG / INR' : 'XAU / INR'} ·{' '}
                        {activeRate.unit === '10g' ? '10 GRAMS' : '1 KILOGRAM'}
                      </span>
                      <span className="text-xs text-pine-500">•</span>
                      <span className="text-xs text-pine-600">{activeRate.purity}</span>
                    </div>

                    {/* 3-Mode Basis Toggle: India Retail (+3% GST) | IBJA Ex-GST | Global Spot */}
                    <div className="inline-flex items-center gap-1 p-1 rounded-full bg-sage-200/80 border border-sage-300/80 text-[11px] font-mono">
                      {([
                        { id: 'india_gst', label: 'India (+3% GST)' },
                        { id: 'ibja_ex_gst', label: 'IBJA Ex-GST' },
                        { id: 'global_spot', label: 'Global Spot' },
                      ] as const).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setPriceMode(tab.id)}
                          className={`px-2.5 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                            priceMode === tab.id
                              ? 'bg-pine-900 text-gold-200 shadow-xs'
                              : 'text-pine-700 hover:text-pine-950'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-3">
                    <h1 className="font-mono text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight text-pine-950 tabular-numbers leading-none">
                      {activeDisplay.price ? formatINR(activeDisplay.price) : 'Syncing...'}
                    </h1>
                    <span className="text-sm font-mono font-semibold text-pine-500">
                      {priceMode === 'india_gst'
                        ? 'INR (Incl. 3% GST)'
                        : priceMode === 'ibja_ex_gst'
                        ? 'INR (IBJA Ex-GST)'
                        : 'INR (COMEX Spot)'}
                    </span>
                  </div>

                  {priceMode === 'india_gst' && activeDisplay.baseExGst && activeDisplay.gstAmount ? (
                    <div className="inline-flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-pine-700 bg-sage-50/80 border border-sage-300/80 px-3 py-1 rounded-full">
                      <span>
                        {isIbjaActive ? 'IBJA' : 'Base'}{' '}
                        <strong className="text-pine-950">{formatINR(activeDisplay.baseExGst)}</strong>
                      </span>
                      <span className="text-sage-400">+</span>
                      <span>
                        3% GST <strong className="text-pine-950">{formatINR(activeDisplay.gstAmount)}</strong>
                      </span>
                      <span className="text-sage-400">·</span>
                      <span className="text-pine-600">
                        City jeweller rates may vary ±₹1–2k (excl. making)
                      </span>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono">
                    {activeDisplay.price !== null && (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          isPositive ? 'text-jade-700' : 'text-rose-800'
                        }`}
                      >
                        {isPositive ? (
                          <TrendingUp className="w-4 h-4" />
                        ) : (
                          <TrendingDown className="w-4 h-4" />
                        )}
                        {formatChangeDelta(activeDisplay.changeAmount)} (
                        {formatPercentage(activeDisplay.changePercentage)}) Today
                      </span>
                    )}
                    <span className="text-sage-400">•</span>
                    <span className="text-pine-600">
                      Prior Close:{' '}
                      <strong className="text-pine-950 tabular-numbers">
                        {activeDisplay.previousClose
                          ? formatINR(activeDisplay.previousClose)
                          : '—'}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Interactive Live Area Curve */}
                <div className="pt-2">
                  <HistoricalChart activeMetal={activeMetal} priceMode={priceMode} />
                </div>

                {/* All 3 Benchmarks Quick Glance Strip */}
                <div className="pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-pine-600 font-semibold">
                      All India Bullion Benchmarks
                    </span>
                    <span className="text-[11px] font-mono text-pine-500">
                      Click to switch active terminal
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(['gold_24k', 'gold_22k', 'silver'] as MetalType[]).map((m) => {
                      const disp = getDisplayRate(m);
                      const selected = activeMetal === m;
                      const up = (disp.changeAmount ?? 0) >= 0;

                      return (
                        <button
                          key={m}
                          onClick={() => setActiveMetal(m)}
                          className={`text-left rounded-2xl p-4 transition-all cursor-pointer border ${
                            selected
                              ? 'bg-pine-900 text-sage-50 border-pine-800 shadow-lg shadow-pine-950/20'
                              : 'bg-sage-50/75 hover:bg-sage-50 text-pine-950 border-sage-300/80'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <span className={selected ? 'text-gold-200' : 'text-pine-600'}>
                              {m === 'gold_24k'
                                ? '24K GOLD · 10g'
                                : m === 'gold_22k'
                                ? '22K GOLD · 10g'
                                : 'SILVER · 1kg'}
                            </span>
                            <ArrowUpRight
                              className={`w-3.5 h-3.5 ${
                                selected ? 'text-gold-300' : 'text-pine-400'
                              }`}
                            />
                          </div>

                          <div className="font-mono text-xl font-bold tabular-numbers mt-2">
                            {disp.price ? formatINR(disp.price) : '—'}
                          </div>

                          <div className="flex items-center justify-between mt-1.5 text-[11px] font-mono">
                            <span
                              className={`font-semibold ${
                                selected
                                  ? up
                                    ? 'text-emerald-300'
                                    : 'text-rose-300'
                                  : up
                                  ? 'text-jade-700'
                                  : 'text-rose-800'
                              }`}
                            >
                              {disp.price !== null ? formatPercentage(disp.changePercentage) : '—'}
                            </span>
                            <span className={selected ? 'text-sage-400' : 'text-pine-500'}>
                              Prev {disp.previousClose ? formatINR(disp.previousClose) : '—'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Bullion News Wire (Top 3 headlines on Market Desk) */}
                <BullionNewsPanel
                  compact
                  onViewAll={() => setActiveView('news')}
                />

                {/* Compact Market Telemetry Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-pine-900/12 text-xs">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-pine-500">Active Feed</div>
                    <div className="font-semibold text-pine-950 mt-0.5 truncate">
                      {overview.providerName || 'Live Bullion Feed'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-pine-500">Gold / Silver</div>
                    <div className="font-mono font-semibold text-pine-950 mt-0.5">{goldSilverRatio}x</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-pine-500">Telegram Cron</div>
                    <div className="font-mono font-semibold text-jade-700 mt-0.5">07:00 AM IST</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-pine-500">Tax Basis</div>
                    <div className="font-semibold text-pine-950 mt-0.5">
                      {priceMode === 'india_gst'
                        ? 'Incl. 3% Indian GST'
                        : priceMode === 'ibja_ex_gst'
                        ? 'IBJA Ex-GST'
                        : 'Global Spot Ex-Duty'}
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT 4 COLUMNS: Live 3D Specimen + Robinhood-Style Quick Valuation Ticket */}
              <div className="xl:col-span-4 space-y-5">
                {/* Interactive 3D Specimen Viewer */}
                <BullionVaultCanvas
                  activeMetal={activeMetal}
                  onMetalChange={(m) => setActiveMetal(m)}
                  compact
                />

                {/* Quick Valuation Ticket */}
                <div className="rounded-3xl bg-sage-50/85 backdrop-blur-md border border-sage-300/80 p-5 shadow-calm space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-display text-sm font-bold text-pine-950">
                        Quick Valuation
                      </div>
                      <div className="text-[11px] text-pine-600">
                        {activeRate.metalName}
                      </div>
                    </div>
                    <button
                      onClick={() => setActiveView('calculator')}
                      className="text-[11px] font-mono font-semibold text-jade-700 hover:text-pine-950 transition-colors cursor-pointer"
                    >
                      Expand →
                    </button>
                  </div>

                  {/* Quick Weight Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '1g', q: 1, u: 'grams' as const },
                      { label: '10g', q: 10, u: 'grams' as const },
                      { label: '1 Tola', q: 1, u: 'tola' as const },
                      { label: '100g', q: 100, u: 'grams' as const },
                      { label: '1 kg', q: 1, u: 'kilo' as const },
                    ].map((p) => {
                      const active = quickQty === p.q && quickUnit === p.u;
                      return (
                        <button
                          key={p.label}
                          onClick={() => {
                            setQuickQty(p.q);
                            setQuickUnit(p.u);
                          }}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold transition-all cursor-pointer ${
                            active
                              ? 'bg-pine-900 text-gold-200'
                              : 'bg-sage-200/75 text-pine-700 hover:bg-sage-200'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Weight + Unit Row */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="number"
                      min="0.1"
                      step="any"
                      value={quickQty}
                      onChange={(e) => setQuickQty(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-full rounded-xl bg-sage-100 border border-sage-300 px-3 py-2.5 font-mono text-sm font-bold text-pine-950 focus:outline-none focus:border-jade-600"
                    />
                    <select
                      value={quickUnit}
                      onChange={(e) =>
                        setQuickUnit(e.target.value as 'grams' | 'tola' | 'kilo')
                      }
                      className="w-full rounded-xl bg-sage-100 border border-sage-300 px-3 py-2.5 text-xs font-semibold text-pine-950 focus:outline-none focus:border-jade-600 cursor-pointer"
                    >
                      <option value="grams">Grams (g)</option>
                      <option value="tola">Tola (11.66g)</option>
                      <option value="kilo">Kilograms (kg)</option>
                    </select>
                  </div>

                  {/* Output Bar */}
                  <div className="rounded-2xl bg-pine-900 text-sage-50 px-4 py-3.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-mono uppercase text-sage-400">
                        Est. Spot Value ({quickGrams.toFixed(1)}g)
                      </div>
                      <div className="font-mono text-xl font-bold satin-gold-text tabular-numbers mt-0.5">
                        {formatINR(quickEstimatedINR)}
                      </div>
                    </div>
                    <div className="text-right text-[10px] font-mono text-sage-300">
                      ₹{Math.round(activePerGram).toLocaleString('en-IN')}/g
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* VIEW 2: 3D ASSAY VAULT (Dedicated Wide Inspection Studio)       */}
          {/* =============================================================== */}
          {activeView === 'vault' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7">
                <BullionVaultCanvas
                  activeMetal={activeMetal}
                  onMetalChange={(m) => setActiveMetal(m)}
                  compact={false}
                />
              </div>

              <div className="lg:col-span-5 space-y-6">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-jade-700 font-semibold">
                    Interactive 3D Mint Inspection
                  </div>
                  <h2 className="font-display text-3xl font-bold text-pine-950 tracking-tight mt-1">
                    {activeRate.metalName}
                  </h2>
                  <p className="text-sm text-pine-600 mt-1.5 leading-relaxed">
                    Inspect the cast bullion geometry, hallmark engraving, and live INR spot conversion in real time. Click and drag directly on the specimen to rotate 360°.
                  </p>
                </div>

                <div className="divide-y divide-pine-900/15 border-y border-pine-900/15 text-xs">
                  <div className="py-3.5 flex items-center justify-between">
                    <span className="font-mono text-pine-500 uppercase">
                      {priceMode === 'india_gst' ? 'India Retail (+3% GST)' : 'Live Benchmark'}
                    </span>
                    <span className="font-mono text-lg font-bold text-pine-950 tabular-numbers">
                      {activeDisplay.price ? formatINR(activeDisplay.price) : '—'}
                    </span>
                  </div>
                  <div className="py-3.5 flex items-center justify-between">
                    <span className="font-mono text-pine-500 uppercase">Fineness / Purity</span>
                    <span className="font-semibold text-pine-900">{activeRate.purity}</span>
                  </div>
                  <div className="py-3.5 flex items-center justify-between">
                    <span className="font-mono text-pine-500 uppercase">Standard Unit</span>
                    <span className="font-mono font-semibold text-pine-900 uppercase">
                      {activeRate.unit === '10g' ? '10 Grams' : '1 Kilogram (1000g)'}
                    </span>
                  </div>
                  <div className="py-3.5 flex items-center justify-between">
                    <span className="font-mono text-pine-500 uppercase">Per Gram Spot</span>
                    <span className="font-mono font-semibold text-pine-900 tabular-numbers">
                      ₹{Math.round(activePerGram).toLocaleString('en-IN')}/g
                    </span>
                  </div>
                  <div className="py-3.5 flex items-center justify-between">
                    <span className="font-mono text-pine-500 uppercase">Prior Close</span>
                    <span className="font-mono font-semibold text-pine-900 tabular-numbers">
                      {activeDisplay.previousClose ? formatINR(activeDisplay.previousClose) : '—'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* VIEW 3: VALUATION STUDIO (Full Interactive Slider Calculator)   */}
          {/* =============================================================== */}
          {activeView === 'calculator' && (
            <div className="space-y-8">
              <BullionCalculator overview={overview} />
            </div>
          )}

          {/* =============================================================== */}
          {/* VIEW 4: MY VAULT (Personal Holdings & Live Profit/Loss)         */}
          {/* =============================================================== */}
          {activeView === 'portfolio' && (
            <div className="py-1">
              <MyVaultPanel
                overview={overview}
                onHoldingsCountChange={setVaultCount}
              />
            </div>
          )}

          {/* =============================================================== */}
          {/* VIEW 5: MARKET NEWS (Live Gold & Silver Newsroom)               */}
          {/* =============================================================== */}
          {activeView === 'news' && (
            <div className="py-1">
              <BullionNewsPanel />
            </div>
          )}

          {/* =============================================================== */}
          {/* VIEW 5: TELEGRAM DESK (07:00 AM IST Broadcast + Phone Mockup)   */}
          {/* =============================================================== */}
          {activeView === 'telegram' && (
            <div className="py-2">
              <NotificationSettings
                config={DEFAULT_NOTIFICATION_CONFIG}
                overview={overview}
              />
            </div>
          )}
        </main>

        {/* Clean Single-Line Compliance Footer */}
        <footer className="mt-auto border-t border-pine-900/12 px-5 sm:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-pine-600">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-jade-600 shrink-0" />
            <span>
              {isIbjaActive ? (
                <>
                  Official <strong>{overview.providerName}</strong> national India bullion benchmark (incl. 3% GST toggle; local city retail rates may vary ±₹1–2k excl. making charges).
                </>
              ) : (
                <>
                  International wholesale spot prices in INR via <strong>{overview.providerName || 'Live Market Feeds'}</strong> (Ex-Customs &amp; GST) — IBJA backup mode.
                </>
              )}
            </span>
          </div>
          <span className="font-mono text-[10px] text-pine-500 shrink-0">
            AurumAlert • Exact 07:00 AM IST Cloud Cron
          </span>
        </footer>
      </div>

      {/* Built-In Nixi-Style Voice & Text AI Assistant (Auto-Navigation + Live Answers) */}
      <VoltaAiAssistant
        onNavigate={(view, metal) => {
          setActiveView(view);
          if (metal) setActiveMetal(metal);
        }}
      />
    </div>
  );
}
