'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  BellRing,
  Plus,
  Trash2,
  RefreshCw,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Terminal,
  Copy,
  Check,
  Database,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { BullionOverview, MetalType } from '@/types/bullion';
import { AlertCondition, AlertStorageMode, PriceTargetAlert } from '@/lib/alerts/types';
import { formatINR } from '@/lib/utils/formatters';

interface PriceAlertsPanelProps {
  overview: BullionOverview;
}

const BOT_COMMANDS: Array<{ cmd: string; desc: string }> = [
  { cmd: '/gold', desc: 'Instant 24K & 22K Gold (10g) + day delta' },
  { cmd: '/silver', desc: 'Instant Fine Silver 999 (1kg) + per-gram' },
  { cmd: '/rates', desc: 'Combined Gold, Silver & Au/Ag snapshot' },
  { cmd: '/news', desc: 'Top 4 India Gold & Silver headlines' },
  { cmd: '/calc 10g 22k 12%', desc: 'Retail showroom bill (+Making & 3% GST)' },
  { cmd: '/alert 24k below 110000', desc: 'Create a live price-target alert from chat' },
  { cmd: '/alerts', desc: 'View all active targets & live spot gap' },
  { cmd: '/delalert <id>', desc: 'Remove an alert by its 6-char ID' },
];

export function PriceAlertsPanel({ overview }: PriceAlertsPanelProps) {
  const [alerts, setAlerts] = useState<PriceTargetAlert[]>([]);
  const [storageMode, setStorageMode] = useState<AlertStorageMode>('local_file');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [checking, setChecking] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  // Form state
  const [metal, setMetal] = useState<MetalType>('gold_24k');
  const [condition, setCondition] = useState<AlertCondition>('below');
  const [targetPrice, setTargetPrice] = useState<string>('');
  const [label, setLabel] = useState<string>('');

  const livePrice = overview.rates[metal]?.price ?? null;

  const loadAlerts = useCallback(async () => {
    try {
      const res = await fetch('/api/alerts', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && Array.isArray(data.alerts)) {
        setAlerts(data.alerts);
        if (data.storageMode) setStorageMode(data.storageMode);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const applyPercentOffset = (pct: number) => {
    if (!livePrice) return;
    const computed = Math.round((livePrice * (1 + pct / 100)) / 100) * 100;
    setTargetPrice(String(computed));
    setCondition(pct < 0 ? 'below' : 'above');
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const parsedPrice = Number(targetPrice.replace(/[₹,]/g, '').trim());
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFeedback({ type: 'error', text: 'Enter a valid target price in INR.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metal,
          condition,
          targetPrice: parsedPrice,
          label: label.trim() || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setFeedback({ type: 'error', text: data.error || 'Could not create alert.' });
      } else {
        setAlerts((prev) => [data.alert, ...prev]);
        setTargetPrice('');
        setLabel('');
        setFeedback({
          type: 'success',
          text: `Target alert #${data.alert.id} created.`,
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error while saving alert.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/alerts?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setAlerts((prev) => prev.filter((a) => a.id !== id));
      }
    } catch {
      // ignore
    }
  };

  const handleToggle = async (alert: PriceTargetAlert) => {
    try {
      const res = await fetch('/api/alerts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: alert.id, active: !alert.active }),
      });
      const data = await res.json();
      if (res.ok && data.alert) {
        setAlerts((prev) => prev.map((a) => (a.id === alert.id ? data.alert : a)));
      }
    } catch {
      // ignore
    }
  };

  const handleCheckNow = async () => {
    setChecking(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/alerts/check', {
        method: 'POST',
        headers: { 'x-aurum-source': 'dashboard' },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFeedback({ type: 'error', text: data.error || 'Target check failed.' });
      } else if (data.triggeredCount > 0) {
        setFeedback({
          type: 'success',
          text: `${data.triggeredCount} price target(s) hit and sent to Telegram!`,
        });
        await loadAlerts();
      } else {
        setFeedback({
          type: 'success',
          text: `Checked ${data.checkedCount} active target(s) against live spot — none crossed yet.`,
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error running target check.' });
    } finally {
      setChecking(false);
    }
  };

  const handleCopyCommand = (cmd: string) => {
    navigator.clipboard?.writeText(cmd).catch(() => {});
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 1500);
  };

  return (
    <div className="pt-8 border-t border-pine-900/12 grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
      {/* LEFT 7 COLUMNS: Custom Price-Target Alerts Manager */}
      <div className="xl:col-span-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-jade-700 font-semibold">
              <BellRing className="w-3.5 h-3.5" />
              <span>Custom Price-Target Engine</span>
            </div>
            <h4 className="font-display text-2xl font-bold text-pine-950 tracking-tight mt-0.5">
              Target Price Alerts
            </h4>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold border ${
                storageMode === 'upstash_redis'
                  ? 'bg-emerald-100/80 text-jade-800 border-jade-300'
                  : 'bg-sage-200/70 text-pine-700 border-sage-300'
              }`}
              title={
                storageMode === 'upstash_redis'
                  ? 'Persisted permanently in Upstash Redis Cloud'
                  : 'Using local file storage — add UPSTASH_REDIS_REST_URL & TOKEN in Vercel for permanent cloud persistence'
              }
            >
              <Database className="w-3 h-3" />
              <span>
                {storageMode === 'upstash_redis' ? 'Upstash Redis' : 'Local Store'}
              </span>
            </span>

            <button
              onClick={handleCheckNow}
              disabled={checking || alerts.filter((a) => a.active).length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-pine-900 hover:bg-pine-800 text-sage-50 font-mono text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Checking...' : 'Check Now'}</span>
            </button>
          </div>
        </div>

        {/* Add New Target Form */}
        <form
          onSubmit={handleCreateAlert}
          className="rounded-3xl bg-sage-50/85 backdrop-blur-md border border-sage-300/80 p-5 shadow-calm space-y-4"
        >
          {/* Metal Selector */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'gold_24k', label: '24K Gold (10g)' },
                { id: 'gold_22k', label: '22K Gold (10g)' },
                { id: 'silver', label: 'Silver 999 (1kg)' },
              ] as Array<{ id: MetalType; label: string }>
            ).map((opt) => (
              <button
                type="button"
                key={opt.id}
                onClick={() => setMetal(opt.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-mono font-semibold transition-all cursor-pointer ${
                  metal === opt.id
                    ? 'bg-pine-900 text-gold-200 shadow-xs'
                    : 'bg-sage-200/70 text-pine-700 hover:bg-sage-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Condition + Target Price Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-sage-200/70 border border-sage-300/70">
              <button
                type="button"
                onClick={() => setCondition('below')}
                className={`inline-flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  condition === 'below'
                    ? 'bg-pine-900 text-sage-50 shadow-xs'
                    : 'text-pine-700 hover:text-pine-950'
                }`}
              >
                <TrendingDown className="w-3.5 h-3.5" />
                <span>Drops ≤</span>
              </button>
              <button
                type="button"
                onClick={() => setCondition('above')}
                className={`inline-flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  condition === 'above'
                    ? 'bg-pine-900 text-sage-50 shadow-xs'
                    : 'text-pine-700 hover:text-pine-950'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Rises ≥</span>
              </button>
            </div>

            <div className="sm:col-span-7 relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-pine-500">
                ₹
              </span>
              <input
                type="number"
                min="1000"
                step="100"
                required
                placeholder={livePrice ? `e.g. ${Math.round(livePrice * 0.98)}` : 'Target INR'}
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                className="w-full rounded-xl bg-sage-100 border border-sage-300 pl-8 pr-3 py-2.5 font-mono text-sm font-bold text-pine-950 focus:outline-none focus:border-jade-600"
              />
            </div>
          </div>

          {/* Quick Offset Chips from Live Spot */}
          {livePrice && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
              <span className="text-pine-500 mr-1">
                Live {formatINR(livePrice)}:
              </span>
              {[-2, -1, 1, 2].map((pct) => (
                <button
                  type="button"
                  key={pct}
                  onClick={() => applyPercentOffset(pct)}
                  className="px-2.5 py-0.5 rounded-full bg-sage-200/80 hover:bg-pine-900 hover:text-gold-200 text-pine-800 font-semibold transition-all cursor-pointer"
                >
                  {pct > 0 ? `+${pct}%` : `${pct}%`}
                </button>
              ))}
            </div>
          )}

          {/* Optional Label + Submit */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              maxLength={60}
              placeholder="Optional note (e.g., Wedding dip buy, Book profit)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="flex-1 rounded-xl bg-sage-100 border border-sage-300 px-3.5 py-2.5 text-xs text-pine-950 placeholder:text-pine-400 focus:outline-none focus:border-jade-600"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-pine-900 hover:bg-pine-800 text-gold-200 font-mono text-xs font-bold transition-all cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'Saving...' : 'Set Alert'}</span>
            </button>
          </div>

          {feedback && (
            <div
              className={`text-xs font-medium px-3.5 py-2 rounded-xl border ${
                feedback.type === 'success'
                  ? 'bg-emerald-50/90 border-jade-300 text-jade-800'
                  : 'bg-rose-50/90 border-rose-300 text-rose-800'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </form>

        {/* Saved Alerts List */}
        <div className="space-y-2.5">
          {loading ? (
            <div className="rounded-2xl bg-sage-50/60 border border-sage-300/70 p-4 text-xs font-mono text-pine-500">
              Loading price targets...
            </div>
          ) : alerts.length === 0 ? (
            <div className="rounded-2xl bg-sage-50/60 border border-dashed border-sage-400/80 p-5 text-center space-y-1">
              <p className="text-xs font-semibold text-pine-900">
                No custom price targets yet
              </p>
              <p className="text-[11px] text-pine-600">
                Set a threshold above — or type <code className="font-mono text-jade-700">/alert 24k below 110000</code> directly inside Telegram.
              </p>
            </div>
          ) : (
            alerts.map((item) => {
              const currentMetalPrice = overview.rates[item.metal]?.price ?? null;
              const diff =
                currentMetalPrice !== null
                  ? currentMetalPrice - item.targetPrice
                  : null;
              const metalLabel =
                item.metal === 'gold_24k'
                  ? '24K Gold · 10g'
                  : item.metal === 'gold_22k'
                  ? '22K Gold · 10g'
                  : 'Silver 999 · 1kg';

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                    item.active
                      ? 'bg-sage-50/85 border-sage-300/85'
                      : 'bg-sage-100/60 border-sage-300/50 opacity-75'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-pine-900 text-gold-200 font-semibold">
                        #{item.id}
                      </span>
                      <span className="text-xs font-bold text-pine-950">
                        {metalLabel}
                      </span>
                      <span
                        className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full ${
                          item.triggeredAt
                            ? 'bg-emerald-100 text-jade-800'
                            : item.active
                            ? 'bg-gold-200/60 text-pine-900'
                            : 'bg-sage-200 text-pine-600'
                        }`}
                      >
                        {item.triggeredAt
                          ? 'HIT'
                          : item.active
                          ? 'ARMED'
                          : 'PAUSED'}
                      </span>
                      <span className="text-[10px] font-mono text-pine-500 uppercase">
                        via {item.source}
                      </span>
                    </div>

                    <div className="text-sm font-mono font-bold text-pine-950">
                      {item.condition === 'below' ? 'Drops ≤ ' : 'Rises ≥ '}
                      {formatINR(item.targetPrice)}
                      {item.label && (
                        <span className="font-sans text-xs font-normal text-pine-600 ml-2">
                          — {item.label}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] font-mono text-pine-600">
                      {item.triggeredAt ? (
                        <span className="inline-flex items-center gap-1 text-jade-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Triggered at {formatINR(item.triggeredPrice ?? item.targetPrice)}
                        </span>
                      ) : diff !== null ? (
                        <span>
                          Live: {formatINR(currentMetalPrice)} (
                          {diff === 0
                            ? 'at target'
                            : `${formatINR(Math.abs(diff))} ${diff > 0 ? 'above' : 'below'} target`}
                          )
                        </span>
                      ) : (
                        <span>Awaiting live quote</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleToggle(item)}
                      title={item.active ? 'Pause alert' : 'Re-arm alert'}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sage-200/80 hover:bg-pine-900 hover:text-sage-50 text-pine-800 text-[11px] font-mono font-semibold transition-all cursor-pointer"
                    >
                      {item.active ? (
                        <>
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>Re-arm</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => handleDelete(item.id)}
                      title="Delete alert"
                      className="p-2 rounded-xl bg-sage-200/70 hover:bg-rose-600 hover:text-white text-pine-700 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT 5 COLUMNS: Interactive Telegram Group Bot Commands Card */}
      <div className="xl:col-span-5 rounded-3xl bg-gradient-to-b from-[#11241E] via-[#0F201A] to-[#0B1713] text-sage-100 p-6 border border-pine-800/80 shadow-xl space-y-5">
        <div>
          <div className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-gold-300 font-semibold">
            <Terminal className="w-3.5 h-3.5" />
            <span>Two-Way Webhook Bot</span>
          </div>
          <h4 className="font-display text-xl font-bold text-sage-50 mt-1">
            Interactive Group Commands
          </h4>
          <p className="text-xs text-sage-300 mt-1.5 leading-relaxed">
            Type any slash command in your personal DM or the <strong className="text-sage-50">Aurum Alerts</strong> group to query live spot rates, calculate retail GST bills, or set targets on the fly.
          </p>
        </div>

        <div className="space-y-2">
          {BOT_COMMANDS.map((item) => {
            const isCopied = copiedCmd === item.cmd;
            return (
              <div
                key={item.cmd}
                className="rounded-xl bg-sage-50/[0.05] hover:bg-sage-50/[0.09] border border-sage-200/10 px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs font-bold text-gold-200 truncate">
                    {item.cmd}
                  </div>
                  <div className="text-[11px] text-sage-300 truncate mt-0.5">
                    {item.desc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCommand(item.cmd)}
                  title="Copy command"
                  className="p-1.5 rounded-lg bg-sage-50/10 hover:bg-gold-300 hover:text-pine-950 text-sage-300 transition-colors cursor-pointer shrink-0"
                >
                  {isCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl bg-pine-800/60 border border-sage-200/10 px-3.5 py-2.5 text-[11px] font-mono text-sage-300">
          Webhook Route:{' '}
          <span className="text-emerald-300">/api/telegram/webhook</span>
        </div>
      </div>
    </div>
  );
}
