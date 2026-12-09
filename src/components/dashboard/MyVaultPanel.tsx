'use client';

import React, { useState, useEffect } from 'react';
import {
  Wallet,
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  Sparkles,
  Coins,
} from 'lucide-react';
import { BullionOverview, MetalType } from '@/types/bullion';
import { formatINR } from '@/lib/utils/formatters';

export interface VaultHolding {
  id: string;
  label: string;
  metal: MetalType;
  weightGrams: number;
  investedINR: number;
  purchaseDate: string;
}

const STORAGE_KEY = 'aurum_alert_personal_vault_v1';

interface MyVaultPanelProps {
  overview: BullionOverview;
  onHoldingsCountChange?: (count: number) => void;
}

export function MyVaultPanel({
  overview,
  onHoldingsCountChange,
}: MyVaultPanelProps) {
  const [holdings, setHoldings] = useState<VaultHolding[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Add-holding form state
  const [label, setLabel] = useState('');
  const [metal, setMetal] = useState<MetalType>('gold_22k');
  const [weight, setWeight] = useState<string>('10');
  const [unit, setUnit] = useState<'grams' | 'tola' | 'kilo'>('grams');
  const [investedINR, setInvestedINR] = useState<string>('92000');
  const [purchaseDate, setPurchaseDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as VaultHolding[];
        if (Array.isArray(parsed)) {
          setHoldings(parsed);
          onHoldingsCountChange?.(parsed.length);
        }
      }
    } catch {
      // Ignore storage read errors
    } finally {
      setHydrated(true);
    }
  }, [onHoldingsCountChange]);

  const persistHoldings = (next: VaultHolding[]) => {
    setHoldings(next);
    onHoldingsCountChange?.(next.length);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  };

  const getPerGramSpot = (m: MetalType): number => {
    if (m === 'gold_24k') return (overview.rates.gold_24k.price ?? 0) / 10;
    if (m === 'gold_22k') return (overview.rates.gold_22k.price ?? 0) / 10;
    return (overview.rates.silver.price ?? 0) / 1000;
  };

  const handleAddHolding = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseFloat(weight);
    const invested = parseFloat(investedINR);
    if (!qty || qty <= 0 || !invested || invested <= 0) return;

    const weightGrams =
      unit === 'tola' ? qty * 11.6638 : unit === 'kilo' ? qty * 1000 : qty;

    const defaultLabel =
      metal === 'gold_24k'
        ? '24K Gold Coin / Bar'
        : metal === 'gold_22k'
        ? '22K Gold Jewellery'
        : 'Fine Silver Bar';

    const newEntry: VaultHolding = {
      id: `hold_${Date.now()}`,
      label: label.trim() || defaultLabel,
      metal,
      weightGrams: Math.round(weightGrams * 100) / 100,
      investedINR: Math.round(invested),
      purchaseDate,
    };

    persistHoldings([newEntry, ...holdings]);
    setLabel('');
  };

  const handleRemove = (id: string) => {
    persistHoldings(holdings.filter((h) => h.id !== id));
  };

  const handleLoadSample = () => {
    const g24 = getPerGramSpot('gold_24k') || 11200;
    const g22 = getPerGramSpot('gold_22k') || 10300;
    const s = getPerGramSpot('silver') || 135;

    const sample: VaultHolding[] = [
      {
        id: `sample_1_${Date.now()}`,
        label: 'Diwali 24K Gold Coin (10g)',
        metal: 'gold_24k',
        weightGrams: 10,
        investedINR: Math.round(g24 * 10 * 0.91),
        purchaseDate: '2025-11-01',
      },
      {
        id: `sample_2_${Date.now()}`,
        label: '22K Hallmark Chain (20g)',
        metal: 'gold_22k',
        weightGrams: 20,
        investedINR: Math.round(g22 * 20 * 0.94),
        purchaseDate: '2026-03-14',
      },
      {
        id: `sample_3_${Date.now()}`,
        label: 'Fine Silver 999 Bar (1kg)',
        metal: 'silver',
        weightGrams: 1000,
        investedINR: Math.round(s * 1000 * 0.89),
        purchaseDate: '2026-06-20',
      },
    ];
    persistHoldings(sample);
  };

  // Portfolio Aggregates
  const totalInvested = holdings.reduce((sum, h) => sum + h.investedINR, 0);
  const totalCurrentValue = holdings.reduce(
    (sum, h) => sum + Math.round(h.weightGrams * getPerGramSpot(h.metal)),
    0
  );
  const totalPnL = totalCurrentValue - totalInvested;
  const totalPnLPct =
    totalInvested > 0 ? Math.round((totalPnL / totalInvested) * 10000) / 100 : 0;
  const isPortfolioUp = totalPnL >= 0;

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-jade-700 font-semibold">
            <Wallet className="w-3.5 h-3.5" />
            <span>Personal Bullion Portfolio</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-pine-950 tracking-tight mt-1">
            My Vault &amp; Live Profit / Loss
          </h2>
          <p className="text-xs sm:text-sm text-pine-600 mt-1">
            Stored privately in your browser (zero login needed) — valued live against real-time spot prices.
          </p>
        </div>

        {holdings.length === 0 && hydrated && (
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto px-4 py-2 rounded-full bg-sage-50/90 hover:bg-sage-50 border border-sage-300 text-xs font-mono font-semibold text-pine-900 transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-gold-500" />
            <span>Load Demo Holdings</span>
          </button>
        )}
      </div>

      {/* Evergreen Pine Portfolio Summary Banner */}
      <div className="pine-panel rounded-3xl p-6 sm:p-7 text-sage-50 relative overflow-hidden">
        <div className="absolute -top-16 right-8 w-56 h-56 rounded-full bg-jade-400/15 blur-3xl pointer-events-none" />
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x divide-sage-200/15">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-sage-400">
              Current Live Worth
            </div>
            <div className="font-mono text-3xl sm:text-4xl font-bold satin-gold-text tabular-numbers mt-1">
              {formatINR(totalCurrentValue)}
            </div>
            <div className="text-[11px] font-mono text-sage-400 mt-1">
              Across {holdings.length} {holdings.length === 1 ? 'holding' : 'holdings'}
            </div>
          </div>

          <div className="pt-4 md:pt-0 md:pl-6">
            <div className="text-[11px] font-mono uppercase tracking-wider text-sage-400">
              Total Invested
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-sage-100 tabular-numbers mt-1">
              {formatINR(totalInvested)}
            </div>
            <div className="text-[11px] font-mono text-sage-400 mt-1">
              Original purchase basis
            </div>
          </div>

          <div className="pt-4 md:pt-0 md:pl-6">
            <div className="text-[11px] font-mono uppercase tracking-wider text-sage-400">
              Unrealized Profit / Loss
            </div>
            <div
              className={`font-mono text-2xl sm:text-3xl font-bold tabular-numbers mt-1 flex items-center gap-2 ${
                holdings.length === 0
                  ? 'text-sage-300'
                  : isPortfolioUp
                  ? 'text-emerald-300'
                  : 'text-rose-300'
              }`}
            >
              {holdings.length > 0 &&
                (isPortfolioUp ? (
                  <TrendingUp className="w-6 h-6 shrink-0" />
                ) : (
                  <TrendingDown className="w-6 h-6 shrink-0" />
                ))}
              <span>
                {totalPnL > 0 ? '+' : totalPnL < 0 ? '-' : ''}
                {formatINR(Math.abs(totalPnL))}
              </span>
            </div>
            <div className="text-[11px] font-mono text-sage-300 mt-1">
              {holdings.length > 0
                ? `${totalPnLPct > 0 ? '+' : ''}${totalPnLPct.toFixed(2)}% overall return`
                : 'Add a holding below to track live P&L'}
            </div>
          </div>
        </div>
      </div>

      {/* Split: Add Holding Form (Left 5) + Live Holdings List (Right 7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAddHolding}
          className="lg:col-span-5 sage-card rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="font-display text-base font-bold text-pine-950">
            Log New Holding
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase tracking-wider text-pine-600 mb-1.5">
              Metal &amp; Purity
            </label>
            <div className="grid grid-cols-3 gap-1.5 bg-sage-200/75 p-1 rounded-xl text-xs font-semibold">
              {([
                { id: 'gold_24k', label: '24K Gold' },
                { id: 'gold_22k', label: '22K Gold' },
                { id: 'silver', label: 'Silver' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetal(m.id)}
                  className={`py-2 rounded-lg transition-all cursor-pointer ${
                    metal === m.id
                      ? 'bg-pine-900 text-sage-50 shadow-xs'
                      : 'text-pine-700 hover:text-pine-950'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase tracking-wider text-pine-600 mb-1.5">
              Label (Optional)
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Diwali 24K Coin or 22K Chain"
              className="w-full rounded-xl bg-sage-100 border border-sage-300 px-3.5 py-2.5 text-sm text-pine-950 focus:outline-none focus:border-jade-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-pine-600 mb-1.5">
                Weight
              </label>
              <input
                type="number"
                step="any"
                min="0.1"
                required
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="w-full rounded-xl bg-sage-100 border border-sage-300 px-3.5 py-2.5 font-mono text-sm font-bold text-pine-950 focus:outline-none focus:border-jade-600"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-pine-600 mb-1.5">
                Unit
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as 'grams' | 'tola' | 'kilo')}
                className="w-full rounded-xl bg-sage-100 border border-sage-300 px-3 py-2.5 text-sm font-semibold text-pine-950 focus:outline-none focus:border-jade-600 cursor-pointer"
              >
                <option value="grams">Grams (g)</option>
                <option value="tola">Tola (11.66g)</option>
                <option value="kilo">Kilograms (kg)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-pine-600 mb-1.5">
                Total Paid (₹ INR)
              </label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={investedINR}
                onChange={(e) => setInvestedINR(e.target.value)}
                className="w-full rounded-xl bg-sage-100 border border-sage-300 px-3.5 py-2.5 font-mono text-sm font-bold text-pine-950 focus:outline-none focus:border-jade-600"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-pine-600 mb-1.5">
                Purchase Date
              </label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-xl bg-sage-100 border border-sage-300 px-3 py-2.5 font-mono text-xs text-pine-950 focus:outline-none focus:border-jade-600"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-pine-900 hover:bg-pine-800 text-sage-50 text-xs font-semibold transition-all cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4 text-gold-200" />
            <span>Add to My Vault</span>
          </button>
        </form>

        {/* Holdings List */}
        <div className="lg:col-span-7 space-y-3">
          {holdings.length === 0 ? (
            <div className="sage-card rounded-3xl p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-sage-200/80 border border-sage-300 flex items-center justify-center mx-auto text-pine-600">
                <Coins className="w-6 h-6" />
              </div>
              <div className="font-display text-lg font-bold text-pine-950">
                Your Vault is Empty
              </div>
              <p className="text-xs text-pine-600 max-w-sm mx-auto leading-relaxed">
                Log your physical coins, bars, or jewellery on the left to track real-time profit &amp; loss against live market rates — or load demo holdings to preview.
              </p>
            </div>
          ) : (
            holdings.map((h) => {
              const currentVal = Math.round(h.weightGrams * getPerGramSpot(h.metal));
              const pnl = currentVal - h.investedINR;
              const pnlPct =
                h.investedINR > 0
                  ? Math.round((pnl / h.investedINR) * 10000) / 100
                  : 0;
              const up = pnl >= 0;

              return (
                <div
                  key={h.id}
                  className="sage-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-pine-900 text-gold-200 uppercase">
                        {h.metal === 'gold_24k'
                          ? '24K GOLD'
                          : h.metal === 'gold_22k'
                          ? '22K GOLD'
                          : 'SILVER 999'}
                      </span>
                      <span className="font-display text-base font-bold text-pine-950">
                        {h.label}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-pine-600 flex flex-wrap items-center gap-3">
                      <span>Weight: {h.weightGrams}g</span>
                      <span>•</span>
                      <span>Paid: {formatINR(h.investedINR)}</span>
                      <span>•</span>
                      <span>{h.purchaseDate}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <div className="sm:text-right">
                      <div className="font-mono text-lg font-bold text-pine-950 tabular-numbers">
                        {formatINR(currentVal)}
                      </div>
                      <div
                        className={`text-xs font-mono font-semibold ${
                          up ? 'text-jade-700' : 'text-rose-800'
                        }`}
                      >
                        {pnl > 0 ? '+' : pnl < 0 ? '-' : ''}
                        {formatINR(Math.abs(pnl))} ({pnlPct > 0 ? '+' : ''}
                        {pnlPct.toFixed(2)}%)
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemove(h.id)}
                      title="Remove holding"
                      className="p-2 rounded-xl text-pine-500 hover:text-rose-700 hover:bg-rose-100/70 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
