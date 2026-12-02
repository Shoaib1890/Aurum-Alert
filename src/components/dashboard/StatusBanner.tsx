'use client';

import React from 'react';
import { Activity, Clock, RefreshCw, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { BullionOverview } from '@/types/bullion';
import { formatISTTimestamp } from '@/lib/utils/formatters';

interface StatusBannerProps {
  overview: BullionOverview;
  onRefresh: () => Promise<void>;
  isRefreshing: boolean;
  cooldownRemaining: number;
}

export function StatusBanner({
  overview,
  onRefresh,
  isRefreshing,
  cooldownRemaining,
}: StatusBannerProps) {
  const isStale = overview.isStale;

  return (
    <div className="space-y-3">
      {/* Warning Alert if Stale */}
      {isStale && (
        <div className="bg-amber-50/90 border border-amber-200 text-amber-900 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <span className="font-semibold text-amber-950">Stale Market Snapshot: </span>
            {overview.staleReason || 'Serving last known verified market snapshot.'}
          </div>
        </div>
      )}

      {/* Editorial Telemetry Bar */}
      <div className="editorial-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left: Data Feed Identity */}
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-alabaster-100 border border-alabaster-300 flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4 text-emerald-700" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-obsidian-950 tracking-tight">
                  Live Spot Feed • {overview.providerName || 'GoldAPI.io'}
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                  Live
                </span>
              </div>
              <p className="text-xs text-obsidian-500 mt-0.5">
                2-call batching (XAU + XAG) with 30-min quota protection • Daily 07:00 AM IST Telegram broadcast
              </p>
            </div>
          </div>

          {/* Right: Telemetry & Refresh Action */}
          <div className="flex flex-wrap items-center gap-2.5">
            {overview.cacheInfo?.isCached && (
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-alabaster-100 border border-alabaster-300/80 text-xs text-obsidian-600 font-mono">
                <Clock className="w-3.5 h-3.5 text-bronze-500" />
                <span>Cached ({Math.floor(overview.cacheInfo.cacheAgeSeconds / 60)}m ago)</span>
              </div>
            )}

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-alabaster-100 border border-alabaster-300/80 text-xs font-mono">
              <span className="text-obsidian-500">Sync:</span>
              <span className="text-obsidian-900 font-medium">
                {overview.lastSuccessfulSync
                  ? formatISTTimestamp(overview.lastSuccessfulSync)
                  : 'Pending'}
              </span>
            </div>

            <Button
              variant="primary"
              size="sm"
              onClick={onRefresh}
              isLoading={isRefreshing}
              disabled={isRefreshing || cooldownRemaining > 0}
              className="rounded-xl text-xs font-medium"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>
                {cooldownRemaining > 0 ? `Cooldown (${cooldownRemaining}s)` : 'Refresh Spot'}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
