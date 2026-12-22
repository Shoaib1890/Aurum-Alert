export type PushNotificationType = 'daily_digest' | 'breaking_news' | 'test';

export type PushStorageMode = 'supabase_postgres' | 'upstash_redis' | 'local_file';

export interface WebPushKeys {
  p256dh: string;
  auth: string;
}

export interface WebPushSubscriptionInput {
  endpoint: string;
  keys: WebPushKeys;
  userId?: string | null;
  deviceId?: string | null;
  deviceLabel?: string | null;
  userAgent?: string | null;
  dailyDigestEnabled?: boolean;
  breakingNewsEnabled?: boolean;
}

export interface StoredPushSubscription {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userId: string | null;
  deviceId: string | null;
  deviceLabel: string | null;
  userAgent: string | null;
  dailyDigestEnabled: boolean;
  breakingNewsEnabled: boolean;
  isActive: boolean;
  failureCount: number;
  lastNotifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ArticleSummary {
  articleId: string;
  title: string;
  source: string;
  link: string;
  bullets: string[];
  provider: 'gemini' | 'groq' | 'nvidia' | 'openrouter' | 'extractive';
  createdAt: string;
  expiresAt: string;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  icon: string;
  badge: string;
  tag: string;
  timestamp: number;
  renotify?: boolean;
  requireInteraction?: boolean;
  data: {
    url: string;
    notificationType: PushNotificationType;
    articleIds: string[];
    primaryArticleUrl?: string;
    sentAt: string;
  };
  actions?: Array<{
    action: string;
    title: string;
  }>;
}

export interface PushDispatchLog {
  id: string;
  notificationType: PushNotificationType;
  dedupKey: string;
  title: string;
  body: string;
  articleIds: string[];
  totalSubscriptions: number;
  deliveredCount: number;
  failedCount: number;
  expiredRemovedCount: number;
  createdAt: string;
}

export interface PushBroadcastResult {
  success: boolean;
  status: 'sent' | 'skipped_duplicate' | 'no_subscriptions' | 'unconfigured' | 'dry_run' | 'no_stories';
  notificationType: PushNotificationType;
  storageMode: PushStorageMode;
  totalSubscriptions: number;
  deliveredCount: number;
  failedCount: number;
  expiredRemovedCount: number;
  articleIds: string[];
  payload?: PushNotificationPayload;
  payloads?: PushNotificationPayload[];
  error?: string;
}
