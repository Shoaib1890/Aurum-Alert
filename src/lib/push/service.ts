import * as webpushNs from 'web-push';
import type {
  PushSubscription as WebPushLibSubscription,
  RequestOptions as WebPushRequestOptions,
  SendResult,
} from 'web-push';
import { BullionNewsItem } from '@/lib/news/types';
import { selectTopNewsStories } from '@/lib/news/service';
import {
  PushBroadcastResult,
  PushNotificationPayload,
  PushNotificationType,
  StoredPushSubscription,
} from './types';
import { PushRepository, pushRepository } from './repository';
import {
  buildBreakingNewsPushPayload,
  buildSingleStoryPushPayload,
  summarizeArticle,
} from './summarizer';
import {
  selectBreakingCandidate,
  selectPeriodicDropCandidate,
} from './breaking';

const webpush =
  (webpushNs as unknown as { default?: typeof webpushNs }).default ?? webpushNs;

const BATCH_SIZE = 20;
const EXPIRED_STATUS_CODES = new Set([404, 410]);

export type SendPushTransport = (
  subscription: WebPushLibSubscription,
  payload: string,
  options?: WebPushRequestOptions
) => Promise<SendResult | void>;

interface VapidConfig {
  subject: string;
  publicKey: string;
  privateKey: string;
}

export function getVapidPublicKey(): string | null {
  const key = (
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
    process.env.VAPID_PUBLIC_KEY ||
    ''
  ).trim();
  if (!key || key.includes('your-')) return null;
  return key;
}

function getVapidConfig(): VapidConfig | null {
  const publicKey = getVapidPublicKey();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (
    process.env.VAPID_SUBJECT ||
    'mailto:notifications@volta.news'
  ).trim();

  if (!publicKey || !privateKey || privateKey.includes('your-')) {
    return null;
  }

  return { subject, publicKey, privateKey };
}

export function getTodayISTDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export class WebPushNotificationService {
  private readonly repo: PushRepository;
  private readonly transport: SendPushTransport;
  private vapidInitializedKey: string | null = null;

  constructor(options: {
    repository?: PushRepository;
    transport?: SendPushTransport;
  } = {}) {
    this.repo = options.repository ?? pushRepository;
    this.transport =
      options.transport ??
      ((sub, payload, reqOptions) => webpush.sendNotification(sub, payload, reqOptions));
  }

  public isConfigured(): boolean {
    return Boolean(getVapidConfig());
  }

  private ensureVapidConfigured(): VapidConfig | null {
    const config = getVapidConfig();
    if (!config) return null;

    const fingerprint = `${config.subject}|${config.publicKey}|${config.privateKey.slice(0, 8)}`;
    if (this.vapidInitializedKey !== fingerprint) {
      webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
      this.vapidInitializedKey = fingerprint;
    }

    return config;
  }

  private toWebPushSubscription(sub: StoredPushSubscription): WebPushLibSubscription {
    return {
      endpoint: sub.endpoint,
      keys: {
        p256dh: sub.p256dh,
        auth: sub.auth,
      },
    };
  }

  private extractStatusCode(error: unknown): number | null {
    if (error && typeof error === 'object' && 'statusCode' in error) {
      const code = (error as { statusCode?: unknown }).statusCode;
      if (typeof code === 'number') return code;
    }
    return null;
  }

  /**
   * Sends a single push payload to a list of subscriptions in bounded parallel batches.
   * Automatically removes expired/invalid subscriptions (HTTP 404 / 410) and tracks failures.
   */
  public async broadcastToSubscriptions(
    subscriptions: StoredPushSubscription[],
    payload: PushNotificationPayload,
    options: { ttlSeconds?: number; urgency?: 'very-low' | 'low' | 'normal' | 'high' } = {}
  ): Promise<{
    deliveredCount: number;
    failedCount: number;
    expiredRemovedCount: number;
    errors: string[];
  }> {
    const serialized = JSON.stringify(payload);
    const reqOptions: WebPushRequestOptions = {
      TTL: options.ttlSeconds ?? 60 * 60 * 6, // 6 hours
      urgency: options.urgency ?? 'normal',
      topic: payload.tag.slice(0, 32),
    };

    let deliveredCount = 0;
    let failedCount = 0;
    const expiredEndpoints: string[] = [];
    const errors: string[] = [];

    for (let i = 0; i < subscriptions.length; i += BATCH_SIZE) {
      const batch = subscriptions.slice(i, i + BATCH_SIZE);

      await Promise.all(
        batch.map(async (sub) => {
          try {
            await this.transport(this.toWebPushSubscription(sub), serialized, reqOptions);
            deliveredCount++;
            await this.repo.markSubscriptionDelivered(sub.endpoint);
          } catch (err: unknown) {
            failedCount++;
            const statusCode = this.extractStatusCode(err);

            if (statusCode !== null && EXPIRED_STATUS_CODES.has(statusCode)) {
              expiredEndpoints.push(sub.endpoint);
            } else {
              const removedAfterRetries = await this.repo.recordSubscriptionFailure(sub.endpoint);
              if (removedAfterRetries) {
                expiredEndpoints.push(sub.endpoint);
              }
            }

            const msg = err instanceof Error ? err.message : 'Push delivery error';
            errors.push(`[${statusCode ?? 'ERR'}] ${msg}`);
          }
        })
      );
    }

    let expiredRemovedCount = 0;
    if (expiredEndpoints.length > 0) {
      expiredRemovedCount = await this.repo.deleteSubscriptionsByEndpoints(expiredEndpoints);
    }

    return {
      deliveredCount,
      failedCount,
      expiredRemovedCount,
      errors,
    };
  }

  /**
   * Sends the Daily 7:00 AM IST Top 2 News stories via Web Push as TWO INDIVIDUAL
   * notifications sent one after another (distinct tags so Android & desktop stack
   * both stories cleanly instead of cramming both into one truncated card).
   */
  public async sendDailyNewsDigest(
    news: BullionNewsItem[],
    options: {
      force?: boolean;
      dryRun?: boolean;
      dateKeyIST?: string;
      staggerDelayMs?: number;
    } = {}
  ): Promise<PushBroadcastResult> {
    const storageMode = this.repo.getStorageMode();
    const dateKey = options.dateKeyIST ?? getTodayISTDateKey();
    const dedupKey = `daily:${dateKey}`;
    const staggerDelayMs = options.staggerDelayMs ?? 1200;

    const topTwo = selectTopNewsStories(news, 2);
    if (topTwo.length === 0) {
      return {
        success: false,
        status: 'no_stories',
        notificationType: 'daily_digest',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [],
        error: 'No RSS news articles available for Daily News Brief.',
      };
    }

    const summaries = await Promise.all(
      topTwo.map((article) => summarizeArticle(article, this.repo))
    );
    const payloads = summaries.map((summary, idx) =>
      buildSingleStoryPushPayload(summary, {
        variant: 'daily',
        storyNumber: idx + 1,
        totalStories: summaries.length,
        dateKeyIST: dateKey,
      })
    );
    const articleIds = summaries.map((s) => s.articleId);

    if (options.dryRun) {
      const subs = await this.repo.listActiveSubscriptions({ dailyDigestOnly: true });
      return {
        success: true,
        status: 'dry_run',
        notificationType: 'daily_digest',
        storageMode,
        totalSubscriptions: subs.length,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds,
        payload: payloads[0],
        payloads,
      };
    }

    if (!this.ensureVapidConfigured()) {
      return {
        success: false,
        status: 'unconfigured',
        notificationType: 'daily_digest',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds,
        payload: payloads[0],
        payloads,
        error: 'VAPID keys are not configured. Set NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY.',
      };
    }

    if (!options.force) {
      const alreadySent = await this.repo.hasDispatchDedupKey(dedupKey);
      if (alreadySent) {
        return {
          success: true,
          status: 'skipped_duplicate',
          notificationType: 'daily_digest',
          storageMode,
          totalSubscriptions: 0,
          deliveredCount: 0,
          failedCount: 0,
          expiredRemovedCount: 0,
          articleIds,
          payload: payloads[0],
          payloads,
          error: `Daily Web Push brief already dispatched for ${dateKey}. Use force=true to resend.`,
        };
      }
    }

    let subscriptions = await this.repo.listActiveSubscriptions({ dailyDigestOnly: true });
    if (subscriptions.length === 0) {
      return {
        success: true,
        status: 'no_subscriptions',
        notificationType: 'daily_digest',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds,
        payload: payloads[0],
        payloads,
      };
    }

    const initialSubCount = subscriptions.length;
    let totalDelivered = 0;
    let totalFailed = 0;
    let totalExpiredRemoved = 0;
    const allErrors: string[] = [];

    for (let i = 0; i < payloads.length; i++) {
      if (i > 0) {
        if (staggerDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, staggerDelayMs));
        }
        // Re-read active subscriptions so any 410 expired devices pruned on story #1 aren't retried
        subscriptions = await this.repo.listActiveSubscriptions({ dailyDigestOnly: true });
        if (subscriptions.length === 0) break;
      }

      const delivery = await this.broadcastToSubscriptions(subscriptions, payloads[i], {
        ttlSeconds: 60 * 60 * 12, // 12h TTL so offline phones receive morning stories when back online
        urgency: 'normal',
      });

      totalDelivered += delivery.deliveredCount;
      totalFailed += delivery.failedCount;
      totalExpiredRemoved += delivery.expiredRemovedCount;
      allErrors.push(...delivery.errors);
    }

    await this.repo.recordDispatchLog({
      notificationType: 'daily_digest',
      dedupKey: options.force ? `${dedupKey}:force:${Date.now()}` : dedupKey,
      title: payloads.map((p) => p.title).join(' | '),
      body: payloads.map((p) => `${p.title}\n${p.body}`).join('\n\n'),
      articleIds,
      totalSubscriptions: initialSubCount,
      deliveredCount: totalDelivered,
      failedCount: totalFailed,
      expiredRemovedCount: totalExpiredRemoved,
    });

    return {
      success: totalDelivered > 0 || totalExpiredRemoved >= initialSubCount,
      status: 'sent',
      notificationType: 'daily_digest',
      storageMode,
      totalSubscriptions: initialSubCount,
      deliveredCount: totalDelivered,
      failedCount: totalFailed,
      expiredRemovedCount: totalExpiredRemoved,
      articleIds,
      payload: payloads[0],
      payloads,
      ...(allErrors.length > 0 && totalDelivered === 0
        ? { error: allErrors.slice(0, 3).join(' | ') }
        : {}),
    };
  }

  /**
   * Sends 1 fresh, single-story notification from time to time throughout active IST hours
   * (08:00–22:00 IST), prioritizing genuine breaking news first and otherwise picking the
   * freshest unseen story with natural randomized spacing (90–180 min) and zero repeats.
   */
  public async sendPeriodicNewsDrop(
    news: BullionNewsItem[],
    options: {
      force?: boolean;
      dryRun?: boolean;
      nowMs?: number;
      randomFn?: () => number;
      minIntervalMinutes?: number;
      maxIntervalMinutes?: number;
      maxDropsPer24h?: number;
    } = {}
  ): Promise<
    PushBroadcastResult & {
      mode?: 'breaking' | 'periodic_drop';
      skippedReason?: string;
    }
  > {
    // 1. Check if genuine high-impact breaking news is present first (bypasses random drop wait)
    if (!options.force) {
      const breakingRes = await this.checkAndSendBreakingNews(news, {
        dryRun: options.dryRun,
        nowMs: options.nowMs,
      });
      if (breakingRes.status === 'sent' || breakingRes.status === 'dry_run') {
        return { ...breakingRes, mode: 'breaking' };
      }
    }

    const storageMode = this.repo.getStorageMode();

    // Load all recent logs (7 AM daily brief + previous drops/breaking) for strict 24h dedup
    const [recentDailyLogs, recentDropLogs] = await Promise.all([
      this.repo.getRecentDispatchLogs('daily_digest', 24),
      this.repo.getRecentDispatchLogs('breaking_news', 24),
    ]);
    const recentAllLogs = [...recentDailyLogs, ...recentDropLogs];

    const { article, skippedReason } = selectPeriodicDropCandidate(news, recentAllLogs, {
      nowMs: options.nowMs,
      force: options.force,
      randomFn: options.randomFn,
      minIntervalMinutes: options.minIntervalMinutes,
      maxIntervalMinutes: options.maxIntervalMinutes,
      maxDropsPer24h: options.maxDropsPer24h,
    });

    if (!article) {
      return {
        success: true,
        status: 'no_stories',
        notificationType: 'breaking_news',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [],
        mode: 'periodic_drop',
        skippedReason,
      };
    }

    const summary = await summarizeArticle(article, this.repo);
    const payload = buildSingleStoryPushPayload(summary, { variant: 'drop' });
    const dedupKey = `drop:${summary.articleId}`;

    if (options.dryRun) {
      const subs = await this.repo.listActiveSubscriptions({ breakingNewsOnly: true });
      return {
        success: true,
        status: 'dry_run',
        notificationType: 'breaking_news',
        storageMode,
        totalSubscriptions: subs.length,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [summary.articleId],
        payload,
        mode: 'periodic_drop',
      };
    }

    if (!this.ensureVapidConfigured()) {
      return {
        success: false,
        status: 'unconfigured',
        notificationType: 'breaking_news',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [summary.articleId],
        payload,
        mode: 'periodic_drop',
        error: 'VAPID keys are not configured.',
      };
    }

    if (!options.force && (await this.repo.hasDispatchDedupKey(dedupKey))) {
      return {
        success: true,
        status: 'skipped_duplicate',
        notificationType: 'breaking_news',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [summary.articleId],
        payload,
        mode: 'periodic_drop',
      };
    }

    const subscriptions = await this.repo.listActiveSubscriptions({ breakingNewsOnly: true });
    if (subscriptions.length === 0) {
      return {
        success: true,
        status: 'no_subscriptions',
        notificationType: 'breaking_news',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [summary.articleId],
        payload,
        mode: 'periodic_drop',
      };
    }

    const delivery = await this.broadcastToSubscriptions(subscriptions, payload, {
      ttlSeconds: 60 * 60 * 4, // 4h TTL for periodic news drops
      urgency: 'normal',
    });

    await this.repo.recordDispatchLog({
      notificationType: 'breaking_news',
      dedupKey: options.force ? `${dedupKey}:force:${Date.now()}` : dedupKey,
      title: payload.title,
      body: payload.body,
      articleIds: [summary.articleId],
      totalSubscriptions: subscriptions.length,
      deliveredCount: delivery.deliveredCount,
      failedCount: delivery.failedCount,
      expiredRemovedCount: delivery.expiredRemovedCount,
    });

    return {
      success: delivery.deliveredCount > 0 || delivery.expiredRemovedCount === subscriptions.length,
      status: 'sent',
      notificationType: 'breaking_news',
      storageMode,
      totalSubscriptions: subscriptions.length,
      deliveredCount: delivery.deliveredCount,
      failedCount: delivery.failedCount,
      expiredRemovedCount: delivery.expiredRemovedCount,
      articleIds: [summary.articleId],
      payload,
      mode: 'periodic_drop',
      ...(delivery.errors.length > 0 && delivery.deliveredCount === 0
        ? { error: delivery.errors.slice(0, 3).join(' | ') }
        : {}),
    };
  }

  /**
   * Evaluates RSS articles for genuinely important Breaking News and pushes immediately
   * with strict importance scoring, deduplication, and anti-spam cooldowns.
   */
  public async checkAndSendBreakingNews(
    news: BullionNewsItem[],
    options: { force?: boolean; dryRun?: boolean; nowMs?: number } = {}
  ): Promise<
    PushBroadcastResult & {
      breakingScore?: number;
      breakingReasons?: string[];
      skippedReason?: string;
    }
  > {
    const storageMode = this.repo.getStorageMode();
    const recentLogs = await this.repo.getRecentDispatchLogs('breaking_news', 24);

    const { candidate, skippedReason } = selectBreakingCandidate(
      news,
      options.force ? [] : recentLogs,
      { nowMs: options.nowMs }
    );

    if (!candidate) {
      return {
        success: true,
        status: 'no_stories',
        notificationType: 'breaking_news',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [],
        skippedReason,
      };
    }

    const summary = await summarizeArticle(candidate.article, this.repo);
    const payload = buildBreakingNewsPushPayload(summary);
    const dedupKey = `breaking:${summary.articleId}`;

    if (options.dryRun) {
      const subs = await this.repo.listActiveSubscriptions({ breakingNewsOnly: true });
      return {
        success: true,
        status: 'dry_run',
        notificationType: 'breaking_news',
        storageMode,
        totalSubscriptions: subs.length,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [summary.articleId],
        payload,
        breakingScore: candidate.score,
        breakingReasons: candidate.reasons,
      };
    }

    if (!this.ensureVapidConfigured()) {
      return {
        success: false,
        status: 'unconfigured',
        notificationType: 'breaking_news',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [summary.articleId],
        payload,
        breakingScore: candidate.score,
        breakingReasons: candidate.reasons,
        error: 'VAPID keys are not configured.',
      };
    }

    if (!options.force && (await this.repo.hasDispatchDedupKey(dedupKey))) {
      return {
        success: true,
        status: 'skipped_duplicate',
        notificationType: 'breaking_news',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [summary.articleId],
        payload,
        breakingScore: candidate.score,
        breakingReasons: candidate.reasons,
      };
    }

    const subscriptions = await this.repo.listActiveSubscriptions({ breakingNewsOnly: true });
    if (subscriptions.length === 0) {
      return {
        success: true,
        status: 'no_subscriptions',
        notificationType: 'breaking_news',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [summary.articleId],
        payload,
        breakingScore: candidate.score,
        breakingReasons: candidate.reasons,
      };
    }

    const delivery = await this.broadcastToSubscriptions(subscriptions, payload, {
      ttlSeconds: 60 * 60 * 2, // 2h TTL for time-sensitive breaking news
      urgency: 'high',
    });

    await this.repo.recordDispatchLog({
      notificationType: 'breaking_news',
      dedupKey: options.force ? `${dedupKey}:force:${Date.now()}` : dedupKey,
      title: payload.title,
      body: payload.body,
      articleIds: [summary.articleId],
      totalSubscriptions: subscriptions.length,
      deliveredCount: delivery.deliveredCount,
      failedCount: delivery.failedCount,
      expiredRemovedCount: delivery.expiredRemovedCount,
    });

    return {
      success: delivery.deliveredCount > 0 || delivery.expiredRemovedCount === subscriptions.length,
      status: 'sent',
      notificationType: 'breaking_news',
      storageMode,
      totalSubscriptions: subscriptions.length,
      deliveredCount: delivery.deliveredCount,
      failedCount: delivery.failedCount,
      expiredRemovedCount: delivery.expiredRemovedCount,
      articleIds: [summary.articleId],
      payload,
      breakingScore: candidate.score,
      breakingReasons: candidate.reasons,
    };
  }

  /**
   * Sends a single test Web Push notification to one verified subscriber endpoint.
   */
  public async sendTestNotificationToEndpoint(
    endpoint: string,
    news: BullionNewsItem[] = []
  ): Promise<PushBroadcastResult> {
    const storageMode = this.repo.getStorageMode();

    if (!this.ensureVapidConfigured()) {
      return {
        success: false,
        status: 'unconfigured',
        notificationType: 'test',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [],
        error: 'VAPID keys are not configured on the server.',
      };
    }

    const subscription = await this.repo.getSubscriptionByEndpoint(endpoint);
    if (!subscription || !subscription.isActive) {
      return {
        success: false,
        status: 'no_subscriptions',
        notificationType: 'test',
        storageMode,
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [],
        error: 'This browser is not currently subscribed. Enable notifications first.',
      };
    }

    const topOne = selectTopNewsStories(news, 1)[0];
    let payload: PushNotificationPayload;

    if (topOne) {
      const summary = await summarizeArticle(topOne, this.repo);
      payload = buildSingleStoryPushPayload(summary, { variant: 'test' });
    } else {
      const now = Date.now();
      payload = {
        title: 'Volta News — Notifications Active',
        body: "• Top 2 individual news cards every morning at 7:00 AM IST.\n• Single-story updates & breaking alerts throughout the day.\nVolta News · Test Notification",
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-72.png',
        tag: `volta-test-${now}`,
        timestamp: now,
        renotify: true,
        data: {
          url: '/?view=news',
          notificationType: 'test',
          articleIds: [],
          sentAt: new Date(now).toISOString(),
        },
        actions: [{ action: 'open', title: 'Read Story' }],
      };
    }

    const delivery = await this.broadcastToSubscriptions([subscription], payload, {
      ttlSeconds: 300,
      urgency: 'high',
    });

    return {
      success: delivery.deliveredCount > 0,
      status: 'sent',
      notificationType: 'test',
      storageMode,
      totalSubscriptions: 1,
      deliveredCount: delivery.deliveredCount,
      failedCount: delivery.failedCount,
      expiredRemovedCount: delivery.expiredRemovedCount,
      articleIds: payload.data.articleIds,
      payload,
      ...(delivery.errors.length > 0 ? { error: delivery.errors[0] } : {}),
    };
  }
}

export const webPushService = new WebPushNotificationService();
export type { PushNotificationType };
