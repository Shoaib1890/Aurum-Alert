'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Newspaper,
  ExternalLink,
  RefreshCw,
  Clock,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { BullionNewsItem, NewsCategory } from '@/lib/news/types';
import { WebPushSubscriptionCard } from '@/components/notifications/WebPushSubscriptionCard';

interface BullionNewsPanelProps {
  compact?: boolean;
  onViewAll?: () => void;
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (isNaN(diffMs) || diffMs < 0) return 'Just now';

  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;

  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(isoDate));
}

function getCategoryBadge(category: NewsCategory) {
  if (category === 'both') {
    return {
      label: 'GOLD & SILVER',
      className: 'bg-gold-100/90 text-gold-600 border-gold-200',
    };
  }
  if (category === 'silver') {
    return {
      label: 'SILVER',
      className: 'bg-sage-200/90 text-pine-800 border-sage-300',
    };
  }
  if (category === 'gold') {
    return {
      label: 'GOLD',
      className: 'bg-gold-100/80 text-gold-600 border-gold-200',
    };
  }
  return {
    label: 'BULLION',
    className: 'bg-jade-50 text-jade-700 border-jade-100',
  };
}

export function BullionNewsPanel({
  compact = false,
  onViewAll,
}: BullionNewsPanelProps) {
  const [category, setCategory] = useState<'all' | 'gold' | 'silver'>('all');
  const [items, setItems] = useState<BullionNewsItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const loadNews = useCallback(
    async (selectedCategory: 'all' | 'gold' | 'silver', forceRefresh = false) => {
      if (forceRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      try {
        const limit = compact ? 3 : 16;
        const url = `/api/news?category=${selectedCategory}&limit=${limit}${
          forceRefresh ? '&refresh=true' : ''
        }`;
        const res = await fetch(url);
        if (res.ok) {
          const json = await res.json();
          setItems(json.items || []);
          if (json.updatedAt) setUpdatedAt(json.updatedAt);
        }
      } catch (err) {
        console.error('Failed to load bullion news:', err);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [compact]
  );

  useEffect(() => {
    loadNews(category, false);
  }, [category, loadNews]);

  // =========================================================================
  // COMPACT MODE: Sleek 3-Headline Bullion Wire on the Market Desk
  // =========================================================================
  if (compact) {
    return (
      <div className="pt-4 border-t border-pine-900/12 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Newspaper className="w-3.5 h-3.5 text-jade-700" />
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-pine-700 font-semibold">
              Live Bullion News Wire
            </span>
          </div>

          {onViewAll && (
            <button
              onClick={onViewAll}
              className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-jade-700 hover:text-pine-950 transition-colors cursor-pointer"
            >
              <span>All headlines</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 rounded-2xl bg-sage-200/60 animate-pulse border border-sage-300/60"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl bg-sage-50/60 border border-sage-300/70 px-4 py-3 text-xs text-pine-600">
            Live bullion headlines are temporarily unavailable.
          </div>
        ) : (
          <div className="divide-y divide-pine-900/10 rounded-2xl bg-sage-50/75 border border-sage-300/80 overflow-hidden">
            {items.slice(0, 3).map((item, idx) => {
              const badge = getCategoryBadge(item.category);
              return (
                <a
                  key={`${item.id}-${idx}`}
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start justify-between gap-4 px-4 py-3 hover:bg-sage-100/90 transition-colors group"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                      <span
                        className={`px-1.5 py-0.5 rounded border font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="font-semibold text-pine-700">{item.source}</span>
                      <span className="text-sage-400">•</span>
                      <span className="text-pine-500">
                        {formatRelativeTime(item.publishedAt)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-[13px] font-semibold text-pine-950 group-hover:text-jade-700 transition-colors leading-snug line-clamp-1">
                      {item.title}
                    </p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-pine-400 group-hover:text-jade-700 shrink-0 mt-1" />
                </a>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // FULL WORKSPACE VIEW: Dedicated Gold & Silver Market Newsroom
  // =========================================================================
  const leadStory = items[0];
  const restStories = items.slice(1);

  return (
    <div className="space-y-6">
      {/* Header + Category Filter Pills */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-jade-700 font-semibold">
            <span className="w-2 h-2 rounded-full bg-jade-500 animate-pulse" />
            <span>Live Bullion Intelligence</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-pine-950 tracking-tight mt-1">
            Gold &amp; Silver Market News
          </h2>
          <p className="text-xs sm:text-sm text-pine-600 mt-1">
            Real-time India &amp; global precious-metals coverage — top 2 stories are delivered at 07:00 AM IST via Browser Push &amp; Telegram.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Filter Pills */}
          <div className="inline-flex items-center gap-1 bg-sage-200/75 p-1 rounded-full border border-sage-300/80 text-xs font-semibold">
            {([
              { id: 'all', label: 'All News' },
              { id: 'gold', label: 'Gold' },
              { id: 'silver', label: 'Silver' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setCategory(tab.id)}
                className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                  category === tab.id
                    ? 'bg-pine-900 text-sage-50 shadow-sm'
                    : 'text-pine-700 hover:text-pine-950'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => loadNews(category, true)}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-sage-50/90 hover:bg-sage-50 border border-sage-300 text-xs font-mono font-semibold text-pine-900 transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Opt-In Browser Web Push Notification Controls */}
      <WebPushSubscriptionCard compact />

      {/* Loading State */}
      {isLoading ? (
        <div className="space-y-4">
          <div className="h-44 rounded-3xl bg-sage-200/70 animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-sage-200/60 animate-pulse" />
            ))}
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="sage-card rounded-3xl p-10 text-center space-y-2">
          <Newspaper className="w-8 h-8 text-pine-400 mx-auto" />
          <div className="font-display text-base font-bold text-pine-950">
            No headlines matched this filter
          </div>
          <p className="text-xs text-pine-600">
            Try switching to &ldquo;All News&rdquo; or clicking Refresh to pull the latest market wire.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Featured Lead Story in Evergreen Pine */}
          {leadStory && (
            <a
              href={leadStory.link}
              target="_blank"
              rel="noopener noreferrer"
              className="block pine-panel rounded-3xl p-6 sm:p-7 text-sage-50 relative overflow-hidden group"
            >
              <div className="absolute -top-16 -right-12 w-60 h-60 rounded-full bg-jade-400/15 blur-3xl pointer-events-none" />

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2.5 text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gold-300 text-pine-950 font-bold uppercase">
                    <Sparkles className="w-3 h-3" />
                    Top Story
                  </span>
                  <span className="text-gold-200 font-semibold">{leadStory.source}</span>
                  <span className="text-sage-400">•</span>
                  <span className="text-sage-300 inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatRelativeTime(leadStory.publishedAt)}
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-mono text-gold-200 group-hover:translate-x-0.5 transition-transform">
                  Read full story <ExternalLink className="w-3.5 h-3.5" />
                </span>
              </div>

              <h3 className="relative z-10 font-display text-xl sm:text-2xl font-bold text-sage-50 group-hover:text-gold-200 transition-colors leading-snug max-w-4xl">
                {leadStory.title}
              </h3>
            </a>
          )}

          {/* Remaining Headlines Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {restStories.map((item, idx) => {
              const badge = getCategoryBadge(item.category);
              return (
                <a
                  key={`${item.id}-${idx}`}
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sage-card rounded-2xl p-5 flex flex-col justify-between gap-4 group"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span
                        className={`px-2 py-0.5 rounded-md border font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-pine-500 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatRelativeTime(item.publishedAt)}
                      </span>
                    </div>

                    <h4 className="font-display text-base font-bold text-pine-950 group-hover:text-jade-700 transition-colors leading-snug">
                      {item.title}
                    </h4>
                  </div>

                  <div className="pt-3 border-t border-sage-300/60 flex items-center justify-between text-[11px] font-mono text-pine-600">
                    <span className="font-semibold text-pine-800">{item.source}</span>
                    <span className="inline-flex items-center gap-1 text-jade-700">
                      Read <ExternalLink className="w-3 h-3" />
                    </span>
                  </div>
                </a>
              );
            })}
          </div>

          {updatedAt && (
            <div className="text-[11px] font-mono text-pine-500 text-right">
              Feed synced {formatRelativeTime(updatedAt)} • Included in 07:00 AM IST Telegram digest
            </div>
          )}
        </div>
      )}
    </div>
  );
}
