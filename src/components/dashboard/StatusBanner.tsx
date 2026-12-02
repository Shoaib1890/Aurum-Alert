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
      {isStale && (
        <div className="bg-amber-100/75 border border-amber-300/80 text-amber-950 rounded-2xl p-3.5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <span className="font-semibold">Stale Market Snapshot: </span>
            {overview.staleReason || 'Serving last known verified market snapshot.'}
          </div>
        </div>
      )}

      <div className="sage-card rounded-2xl px-4 py-3.5 sm:px-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-jade-50 border border-sage-300 flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4 text-jade-600" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-pine-950">
                  {overview.providerName || 'GoldAPI.io'} Feed
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-jade-50 text-jade-700 border border-sage-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-jade-500 animate-pulse" />
                  ONLINE
                </span>
              </div>
              <p className="text-[11px] text-pine-600">
                2-call parallel XAU+XAG batching • 30-min quota cache • Exact 07:00 AM IST Telegram broadcast
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {overview.cacheInfo?.isCached && (
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sage-200/65 border border-sage-300/80 text-[11px] text-pine-700 font-mono">
                <Clock className="w-3.5 h-3.5 text-jade-600" />
                <span>Cached {Math.floor(overview.cacheInfo.cacheAgeSeconds / 60)}m ago</span>
              </div>
            )}

            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sage-200/65 border border-sage-300/80 text-[11px] font-mono">
              <span className="text-pine-500">Updated:</span>
              <span className="text-pine-900 font-medium">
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
              className="rounded-xl text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>
                {cooldownRemaining > 0 ? `Wait ${cooldownRemaining}s` : 'Refresh Spot'}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
