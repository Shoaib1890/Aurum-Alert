import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  ArticleSummary,
  PushDispatchLog,
  PushNotificationType,
  PushStorageMode,
  StoredPushSubscription,
  WebPushSubscriptionInput,
} from './types';

const REDIS_STORE_KEY = 'volta_news:web_push_store:v1';
const MAX_LOCAL_LOGS = 100;
const MAX_LOCAL_SUMMARIES = 120;

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const LOCAL_DATA_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'aurum-alert-data')
  : path.join(process.cwd(), '.data');
const LOCAL_STORE_FILE = path.join(LOCAL_DATA_DIR, 'web-push-store.json');

interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
}

interface UpstashConfig {
  url: string;
  token: string;
}

interface FallbackStoreSnapshot {
  subscriptions: StoredPushSubscription[];
  summaries: Record<string, ArticleSummary>;
  dispatchLogs: PushDispatchLog[];
}

interface SupabaseSubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_id: string | null;
  device_id: string | null;
  device_label: string | null;
  user_agent: string | null;
  daily_digest_enabled: boolean;
  breaking_news_enabled: boolean;
  is_active: boolean;
  failure_count: number;
  last_notified_at: string | null;
  created_at: string;
  updated_at: string;
}

interface SupabaseSummaryRow {
  article_id: string;
  title: string;
  source: string;
  link: string;
  bullets: string[];
  provider: 'gemini' | 'groq' | 'nvidia' | 'openrouter' | 'extractive';
  created_at: string;
  expires_at: string;
}

interface SupabaseDispatchLogRow {
  id: string;
  notification_type: PushNotificationType;
  dedup_key: string;
  title: string;
  body: string;
  article_ids: string[];
  total_subscriptions: number;
  delivered_count: number;
  failed_count: number;
  expired_removed_count: number;
  created_at: string;
}

function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (
    !url ||
    !serviceRoleKey ||
    url.includes('your-project') ||
    serviceRoleKey.includes('your-supabase')
  ) {
    return null;
  }

  return { url: url.replace(/\/+$/, ''), serviceRoleKey };
}

function getUpstashConfig(): UpstashConfig | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (
    !url ||
    !token ||
    url.includes('your-upstash') ||
    token.includes('your-upstash')
  ) {
    return null;
  }

  return { url: url.replace(/\/+$/, ''), token };
}

function mapSubscriptionRow(row: SupabaseSubscriptionRow): StoredPushSubscription {
  return {
    id: row.id,
    endpoint: row.endpoint,
    p256dh: row.p256dh,
    auth: row.auth,
    userId: row.user_id,
    deviceId: row.device_id,
    deviceLabel: row.device_label,
    userAgent: row.user_agent,
    dailyDigestEnabled: row.daily_digest_enabled,
    breakingNewsEnabled: row.breaking_news_enabled,
    isActive: row.is_active,
    failureCount: row.failure_count,
    lastNotifiedAt: row.last_notified_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSummaryRow(row: SupabaseSummaryRow): ArticleSummary {
  return {
    articleId: row.article_id,
    title: row.title,
    source: row.source,
    link: row.link,
    bullets: Array.isArray(row.bullets) ? row.bullets : [],
    provider: row.provider || 'extractive',
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

function mapDispatchLogRow(row: SupabaseDispatchLogRow): PushDispatchLog {
  return {
    id: row.id,
    notificationType: row.notification_type,
    dedupKey: row.dedup_key,
    title: row.title,
    body: row.body,
    articleIds: Array.isArray(row.article_ids) ? row.article_ids : [],
    totalSubscriptions: row.total_subscriptions,
    deliveredCount: row.delivered_count,
    failedCount: row.failed_count,
    expiredRemovedCount: row.expired_removed_count,
    createdAt: row.created_at,
  };
}

async function supabaseRest<T>(
  config: SupabaseConfig,
  endpointPath: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    prefer?: string;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    apikey: config.serviceRoleKey,
    Authorization: `Bearer ${config.serviceRoleKey}`,
    'Content-Type': 'application/json',
  };

  if (options.prefer) {
    headers.Prefer = options.prefer;
  }

  const res = await fetch(`${config.url}/rest/v1/${endpointPath}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Supabase PostgREST HTTP ${res.status}: ${errText}`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

async function upstashCommand<T = unknown>(
  config: UpstashConfig,
  command: (string | number)[]
): Promise<T | null> {
  const res = await fetch(config.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Upstash Redis HTTP ${res.status}: ${res.statusText}`);
  }

  const data = (await res.json()) as { result?: T; error?: string };
  if (data.error) {
    throw new Error(`Upstash Redis error: ${data.error}`);
  }
  return (data.result ?? null) as T | null;
}

function emptySnapshot(): FallbackStoreSnapshot {
  return {
    subscriptions: [],
    summaries: {},
    dispatchLogs: [],
  };
}

function readLocalSnapshot(filePath: string): FallbackStoreSnapshot {
  try {
    if (!fs.existsSync(filePath)) return emptySnapshot();
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<FallbackStoreSnapshot>;
    return {
      subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
      summaries: parsed.summaries && typeof parsed.summaries === 'object' ? parsed.summaries : {},
      dispatchLogs: Array.isArray(parsed.dispatchLogs) ? parsed.dispatchLogs : [],
    };
  } catch {
    return emptySnapshot();
  }
}

function writeLocalSnapshot(filePath: string, snapshot: FallbackStoreSnapshot): void {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(snapshot, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[PushRepository] Failed to write local snapshot:', err);
  }
}

export class PushRepository {
  private readonly localFilePath: string;

  constructor(options: { localFilePath?: string } = {}) {
    this.localFilePath = options.localFilePath ?? LOCAL_STORE_FILE;
  }

  public getStorageMode(): PushStorageMode {
    if (getSupabaseConfig()) return 'supabase_postgres';
    if (getUpstashConfig()) return 'upstash_redis';
    return 'local_file';
  }

  private async readFallbackSnapshot(): Promise<FallbackStoreSnapshot> {
    const upstash = getUpstashConfig();
    if (upstash) {
      try {
        const raw = await upstashCommand<string | null>(upstash, ['GET', REDIS_STORE_KEY]);
        if (!raw) return emptySnapshot();
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        return {
          subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
          summaries: parsed.summaries && typeof parsed.summaries === 'object' ? parsed.summaries : {},
          dispatchLogs: Array.isArray(parsed.dispatchLogs) ? parsed.dispatchLogs : [],
        };
      } catch (err) {
        console.warn('[PushRepository] Upstash read failed, falling back to local file:', err);
      }
    }
    return readLocalSnapshot(this.localFilePath);
  }

  private async writeFallbackSnapshot(snapshot: FallbackStoreSnapshot): Promise<void> {
    // Prune logs and expired summaries
    const nowMs = Date.now();
    const prunedSummaries: Record<string, ArticleSummary> = {};
    const summaryEntries = Object.entries(snapshot.summaries)
      .filter(([, s]) => new Date(s.expiresAt).getTime() > nowMs)
      .slice(-MAX_LOCAL_SUMMARIES);

    for (const [k, v] of summaryEntries) {
      prunedSummaries[k] = v;
    }

    const cleanSnapshot: FallbackStoreSnapshot = {
      subscriptions: snapshot.subscriptions,
      summaries: prunedSummaries,
      dispatchLogs: snapshot.dispatchLogs.slice(0, MAX_LOCAL_LOGS),
    };

    const upstash = getUpstashConfig();
    if (upstash) {
      try {
        await upstashCommand(upstash, ['SET', REDIS_STORE_KEY, JSON.stringify(cleanSnapshot)]);
        return;
      } catch (err) {
        console.warn('[PushRepository] Upstash write failed, falling back to local file:', err);
      }
    }

    writeLocalSnapshot(this.localFilePath, cleanSnapshot);
  }

  // =========================================================================
  // 1. SUBSCRIPTIONS CRUD
  // =========================================================================

  public async upsertSubscription(
    input: WebPushSubscriptionInput
  ): Promise<StoredPushSubscription> {
    const now = new Date().toISOString();
    const supabase = getSupabaseConfig();

    if (supabase) {
      try {
        const rows = await supabaseRest<SupabaseSubscriptionRow[]>(
          supabase,
          'push_subscriptions?on_conflict=endpoint',
          {
            method: 'POST',
            prefer: 'resolution=merge-duplicates,return=representation',
            body: {
              endpoint: input.endpoint,
              p256dh: input.keys.p256dh,
              auth: input.keys.auth,
              user_id: input.userId ?? null,
              device_id: input.deviceId ?? null,
              device_label: input.deviceLabel ?? null,
              user_agent: input.userAgent ?? null,
              daily_digest_enabled: input.dailyDigestEnabled ?? true,
              breaking_news_enabled: input.breakingNewsEnabled ?? true,
              is_active: true,
              failure_count: 0,
              updated_at: now,
            },
          }
        );

        if (rows && rows[0]) {
          return mapSubscriptionRow(rows[0]);
        }
      } catch (err) {
        console.warn('[PushRepository] Supabase upsertSubscription failed, falling back:', err);
      }
    }

    const snapshot = await this.readFallbackSnapshot();
    const existingIdx = snapshot.subscriptions.findIndex(
      (sub) => sub.endpoint === input.endpoint
    );

    const nextSub: StoredPushSubscription =
      existingIdx >= 0
        ? {
            ...snapshot.subscriptions[existingIdx],
            p256dh: input.keys.p256dh,
            auth: input.keys.auth,
            userId: input.userId !== undefined ? input.userId : snapshot.subscriptions[existingIdx].userId,
            deviceId: input.deviceId !== undefined ? input.deviceId : snapshot.subscriptions[existingIdx].deviceId,
            deviceLabel: input.deviceLabel !== undefined ? input.deviceLabel : snapshot.subscriptions[existingIdx].deviceLabel,
            userAgent: input.userAgent !== undefined ? input.userAgent : snapshot.subscriptions[existingIdx].userAgent,
            dailyDigestEnabled:
              input.dailyDigestEnabled ?? snapshot.subscriptions[existingIdx].dailyDigestEnabled,
            breakingNewsEnabled:
              input.breakingNewsEnabled ?? snapshot.subscriptions[existingIdx].breakingNewsEnabled,
            isActive: true,
            failureCount: 0,
            updatedAt: now,
          }
        : {
            id: crypto.randomUUID(),
            endpoint: input.endpoint,
            p256dh: input.keys.p256dh,
            auth: input.keys.auth,
            userId: input.userId ?? null,
            deviceId: input.deviceId ?? null,
            deviceLabel: input.deviceLabel ?? null,
            userAgent: input.userAgent ?? null,
            dailyDigestEnabled: input.dailyDigestEnabled ?? true,
            breakingNewsEnabled: input.breakingNewsEnabled ?? true,
            isActive: true,
            failureCount: 0,
            lastNotifiedAt: null,
            createdAt: now,
            updatedAt: now,
          };

    if (existingIdx >= 0) {
      snapshot.subscriptions[existingIdx] = nextSub;
    } else {
      snapshot.subscriptions.unshift(nextSub);
    }

    await this.writeFallbackSnapshot(snapshot);
    return nextSub;
  }

  public async getSubscriptionByEndpoint(
    endpoint: string
  ): Promise<StoredPushSubscription | null> {
    const supabase = getSupabaseConfig();
    if (supabase) {
      try {
        const encoded = encodeURIComponent(endpoint);
        const rows = await supabaseRest<SupabaseSubscriptionRow[]>(
          supabase,
          `push_subscriptions?endpoint=eq.${encoded}&limit=1`
        );
        return rows && rows[0] ? mapSubscriptionRow(rows[0]) : null;
      } catch (err) {
        console.warn('[PushRepository] Supabase getSubscriptionByEndpoint failed:', err);
      }
    }

    const snapshot = await this.readFallbackSnapshot();
    return snapshot.subscriptions.find((sub) => sub.endpoint === endpoint) ?? null;
  }

  public async listActiveSubscriptions(filter?: {
    dailyDigestOnly?: boolean;
    breakingNewsOnly?: boolean;
    userId?: string;
  }): Promise<StoredPushSubscription[]> {
    const supabase = getSupabaseConfig();
    if (supabase) {
      try {
        const params: string[] = ['is_active=eq.true'];
        if (filter?.dailyDigestOnly) params.push('daily_digest_enabled=eq.true');
        if (filter?.breakingNewsOnly) params.push('breaking_news_enabled=eq.true');
        if (filter?.userId) params.push(`user_id=eq.${encodeURIComponent(filter.userId)}`);
        params.push('order=created_at.desc');

        const rows = await supabaseRest<SupabaseSubscriptionRow[]>(
          supabase,
          `push_subscriptions?${params.join('&')}`
        );
        return (rows || []).map(mapSubscriptionRow);
      } catch (err) {
        console.warn('[PushRepository] Supabase listActiveSubscriptions failed:', err);
      }
    }

    const snapshot = await this.readFallbackSnapshot();
    return snapshot.subscriptions.filter((sub) => {
      if (!sub.isActive) return false;
      if (filter?.dailyDigestOnly && !sub.dailyDigestEnabled) return false;
      if (filter?.breakingNewsOnly && !sub.breakingNewsEnabled) return false;
      if (filter?.userId && sub.userId !== filter.userId) return false;
      return true;
    });
  }

  public async updateSubscriptionPreferences(
    endpoint: string,
    prefs: { dailyDigestEnabled?: boolean; breakingNewsEnabled?: boolean }
  ): Promise<StoredPushSubscription | null> {
    const now = new Date().toISOString();
    const supabase = getSupabaseConfig();

    if (supabase) {
      try {
        const body: Record<string, unknown> = { updated_at: now };
        if (typeof prefs.dailyDigestEnabled === 'boolean') {
          body.daily_digest_enabled = prefs.dailyDigestEnabled;
        }
        if (typeof prefs.breakingNewsEnabled === 'boolean') {
          body.breaking_news_enabled = prefs.breakingNewsEnabled;
        }
        const rows = await supabaseRest<SupabaseSubscriptionRow[]>(
          supabase,
          `push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`,
          {
            method: 'PATCH',
            prefer: 'return=representation',
            body,
          }
        );
        return rows && rows[0] ? mapSubscriptionRow(rows[0]) : null;
      } catch (err) {
        console.warn('[PushRepository] Supabase updateSubscriptionPreferences failed:', err);
      }
    }

    const snapshot = await this.readFallbackSnapshot();
    const idx = snapshot.subscriptions.findIndex((s) => s.endpoint === endpoint);
    if (idx === -1) return null;

    snapshot.subscriptions[idx] = {
      ...snapshot.subscriptions[idx],
      dailyDigestEnabled:
        prefs.dailyDigestEnabled ?? snapshot.subscriptions[idx].dailyDigestEnabled,
      breakingNewsEnabled:
        prefs.breakingNewsEnabled ?? snapshot.subscriptions[idx].breakingNewsEnabled,
      updatedAt: now,
    };

    await this.writeFallbackSnapshot(snapshot);
    return snapshot.subscriptions[idx];
  }

  public async deleteSubscriptionByEndpoint(endpoint: string): Promise<boolean> {
    const supabase = getSupabaseConfig();
    if (supabase) {
      try {
        const rows = await supabaseRest<SupabaseSubscriptionRow[]>(
          supabase,
          `push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`,
          {
            method: 'DELETE',
            prefer: 'return=representation',
          }
        );
        return Array.isArray(rows) && rows.length > 0;
      } catch (err) {
        console.warn('[PushRepository] Supabase deleteSubscriptionByEndpoint failed:', err);
      }
    }

    const snapshot = await this.readFallbackSnapshot();
    const before = snapshot.subscriptions.length;
    snapshot.subscriptions = snapshot.subscriptions.filter((sub) => sub.endpoint !== endpoint);
    if (snapshot.subscriptions.length === before) return false;

    await this.writeFallbackSnapshot(snapshot);
    return true;
  }

  public async deleteSubscriptionsByEndpoints(endpoints: string[]): Promise<number> {
    if (endpoints.length === 0) return 0;

    let removed = 0;
    const supabase = getSupabaseConfig();
    if (supabase) {
      try {
        for (const ep of endpoints) {
          const ok = await this.deleteSubscriptionByEndpoint(ep);
          if (ok) removed++;
        }
        return removed;
      } catch (err) {
        console.warn('[PushRepository] Supabase bulk delete failed:', err);
      }
    }

    const endpointSet = new Set(endpoints);
    const snapshot = await this.readFallbackSnapshot();
    const before = snapshot.subscriptions.length;
    snapshot.subscriptions = snapshot.subscriptions.filter(
      (sub) => !endpointSet.has(sub.endpoint)
    );
    removed = before - snapshot.subscriptions.length;
    if (removed > 0) {
      await this.writeFallbackSnapshot(snapshot);
    }
    return removed;
  }

  public async markSubscriptionDelivered(endpoint: string): Promise<void> {
    const now = new Date().toISOString();
    const supabase = getSupabaseConfig();
    if (supabase) {
      try {
        await supabaseRest(
          supabase,
          `push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`,
          {
            method: 'PATCH',
            body: {
              failure_count: 0,
              last_notified_at: now,
              updated_at: now,
            },
          }
        );
        return;
      } catch (err) {
        console.warn('[PushRepository] Supabase markSubscriptionDelivered failed:', err);
      }
    }

    const snapshot = await this.readFallbackSnapshot();
    const idx = snapshot.subscriptions.findIndex((s) => s.endpoint === endpoint);
    if (idx >= 0) {
      snapshot.subscriptions[idx].failureCount = 0;
      snapshot.subscriptions[idx].lastNotifiedAt = now;
      snapshot.subscriptions[idx].updatedAt = now;
      await this.writeFallbackSnapshot(snapshot);
    }
  }

  public async recordSubscriptionFailure(
    endpoint: string,
    maxFailuresBeforeDelete = 5
  ): Promise<boolean> {
    const sub = await this.getSubscriptionByEndpoint(endpoint);
    if (!sub) return false;

    const nextFailures = sub.failureCount + 1;
    if (nextFailures >= maxFailuresBeforeDelete) {
      await this.deleteSubscriptionByEndpoint(endpoint);
      return true; // removed
    }

    const now = new Date().toISOString();
    const supabase = getSupabaseConfig();
    if (supabase) {
      try {
        await supabaseRest(
          supabase,
          `push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`,
          {
            method: 'PATCH',
            body: { failure_count: nextFailures, updated_at: now },
          }
        );
        return false;
      } catch (err) {
        console.warn('[PushRepository] Supabase recordSubscriptionFailure failed:', err);
      }
    }

    const snapshot = await this.readFallbackSnapshot();
    const idx = snapshot.subscriptions.findIndex((s) => s.endpoint === endpoint);
    if (idx >= 0) {
      snapshot.subscriptions[idx].failureCount = nextFailures;
      snapshot.subscriptions[idx].updatedAt = now;
      await this.writeFallbackSnapshot(snapshot);
    }
    return false;
  }

  // =========================================================================
  // 2. SUMMARY CACHE
  // =========================================================================

  public async getCachedSummary(articleId: string): Promise<ArticleSummary | null> {
    const nowMs = Date.now();
    const supabase = getSupabaseConfig();

    if (supabase) {
      try {
        const rows = await supabaseRest<SupabaseSummaryRow[]>(
          supabase,
          `news_summary_cache?article_id=eq.${encodeURIComponent(articleId)}&limit=1`
        );
        if (rows && rows[0]) {
          const mapped = mapSummaryRow(rows[0]);
          if (new Date(mapped.expiresAt).getTime() > nowMs) {
            return mapped;
          }
        }
        return null;
      } catch (err) {
        console.warn('[PushRepository] Supabase getCachedSummary failed:', err);
      }
    }

    const snapshot = await this.readFallbackSnapshot();
    const hit = snapshot.summaries[articleId];
    if (!hit) return null;
    if (new Date(hit.expiresAt).getTime() <= nowMs) return null;
    return hit;
  }

  public async saveCachedSummary(summary: ArticleSummary): Promise<void> {
    const supabase = getSupabaseConfig();
    if (supabase) {
      try {
        await supabaseRest(
          supabase,
          'news_summary_cache?on_conflict=article_id',
          {
            method: 'POST',
            prefer: 'resolution=merge-duplicates',
            body: {
              article_id: summary.articleId,
              title: summary.title,
              source: summary.source,
              link: summary.link,
              bullets: summary.bullets,
              provider: summary.provider,
              created_at: summary.createdAt,
              expires_at: summary.expiresAt,
            },
          }
        );
        return;
      } catch (err) {
        console.warn('[PushRepository] Supabase saveCachedSummary failed:', err);
      }
    }

    const snapshot = await this.readFallbackSnapshot();
    snapshot.summaries[summary.articleId] = summary;
    await this.writeFallbackSnapshot(snapshot);
  }

  // =========================================================================
  // 3. DISPATCH LOGS & DEDUPLICATION
  // =========================================================================

  public async hasDispatchDedupKey(dedupKey: string): Promise<boolean> {
    const supabase = getSupabaseConfig();
    if (supabase) {
      try {
        const rows = await supabaseRest<Array<{ id: string }>>(
          supabase,
          `push_dispatch_logs?dedup_key=eq.${encodeURIComponent(dedupKey)}&select=id&limit=1`
        );
        return Array.isArray(rows) && rows.length > 0;
      } catch (err) {
        console.warn('[PushRepository] Supabase hasDispatchDedupKey failed:', err);
      }
    }

    const snapshot = await this.readFallbackSnapshot();
    return snapshot.dispatchLogs.some((log) => log.dedupKey === dedupKey);
  }

  public async getRecentDispatchLogs(
    notificationType: PushNotificationType,
    sinceHours = 24
  ): Promise<PushDispatchLog[]> {
    const cutoffIso = new Date(Date.now() - sinceHours * 3600 * 1000).toISOString();
    const supabase = getSupabaseConfig();

    if (supabase) {
      try {
        const rows = await supabaseRest<SupabaseDispatchLogRow[]>(
          supabase,
          `push_dispatch_logs?notification_type=eq.${encodeURIComponent(notificationType)}&created_at=gte.${encodeURIComponent(cutoffIso)}&order=created_at.desc&limit=25`
        );
        return (rows || []).map(mapDispatchLogRow);
      } catch (err) {
        console.warn('[PushRepository] Supabase getRecentDispatchLogs failed:', err);
      }
    }

    const snapshot = await this.readFallbackSnapshot();
    const cutoffMs = new Date(cutoffIso).getTime();
    return snapshot.dispatchLogs.filter(
      (log) =>
        log.notificationType === notificationType &&
        new Date(log.createdAt).getTime() >= cutoffMs
    );
  }

  public async recordDispatchLog(
    entry: Omit<PushDispatchLog, 'id' | 'createdAt'>
  ): Promise<PushDispatchLog> {
    const now = new Date().toISOString();
    const supabase = getSupabaseConfig();

    if (supabase) {
      try {
        const rows = await supabaseRest<SupabaseDispatchLogRow[]>(
          supabase,
          'push_dispatch_logs?on_conflict=dedup_key',
          {
            method: 'POST',
            prefer: 'resolution=merge-duplicates,return=representation',
            body: {
              notification_type: entry.notificationType,
              dedup_key: entry.dedupKey,
              title: entry.title,
              body: entry.body,
              article_ids: entry.articleIds,
              total_subscriptions: entry.totalSubscriptions,
              delivered_count: entry.deliveredCount,
              failed_count: entry.failedCount,
              expired_removed_count: entry.expiredRemovedCount,
              created_at: now,
            },
          }
        );
        if (rows && rows[0]) {
          return mapDispatchLogRow(rows[0]);
        }
      } catch (err) {
        console.warn('[PushRepository] Supabase recordDispatchLog failed:', err);
      }
    }

    const snapshot = await this.readFallbackSnapshot();
    const fullEntry: PushDispatchLog = {
      ...entry,
      id: crypto.randomUUID(),
      createdAt: now,
    };

    const existingIdx = snapshot.dispatchLogs.findIndex(
      (l) => l.dedupKey === entry.dedupKey
    );
    if (existingIdx >= 0) {
      snapshot.dispatchLogs[existingIdx] = fullEntry;
    } else {
      snapshot.dispatchLogs.unshift(fullEntry);
    }

    await this.writeFallbackSnapshot(snapshot);
    return fullEntry;
  }
}

export const pushRepository = new PushRepository();
