-- ==============================================================================
-- VOLTA NEWS / AURUM ALERT: Web Push Notification Schema (PostgreSQL / Supabase)
-- Migration 002: Push Subscriptions, Summary Cache & Dispatch Audit/Dedup Logs
-- ==============================================================================

-- 1. Browser & Device Web Push Subscriptions (Supports multiple devices per user)
CREATE TABLE IF NOT EXISTS push_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    user_id TEXT,
    device_id TEXT,
    device_label TEXT,
    user_agent TEXT,
    daily_digest_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    breaking_news_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    failure_count INT NOT NULL DEFAULT 0,
    last_notified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_active
    ON push_subscriptions (is_active, daily_digest_enabled, breaking_news_enabled);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
    ON push_subscriptions (user_id)
    WHERE user_id IS NOT NULL;

-- 2. Cached News Article Summaries (Prevents repeated AI/extractive generation)
CREATE TABLE IF NOT EXISTS news_summary_cache (
    article_id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    source TEXT NOT NULL,
    link TEXT NOT NULL,
    bullets JSONB NOT NULL,
    provider VARCHAR(32) NOT NULL DEFAULT 'extractive',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + INTERVAL '7 days')
);

CREATE INDEX IF NOT EXISTS idx_news_summary_cache_expires
    ON news_summary_cache (expires_at);

-- 3. Web Push Dispatch Audit & Deduplication Logs (Daily Digest & Breaking News)
CREATE TABLE IF NOT EXISTS push_dispatch_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notification_type VARCHAR(24) NOT NULL CHECK (notification_type IN ('daily_digest', 'breaking_news', 'test')),
    dedup_key TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    article_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_subscriptions INT NOT NULL DEFAULT 0,
    delivered_count INT NOT NULL DEFAULT 0,
    failed_count INT NOT NULL DEFAULT 0,
    expired_removed_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_push_dispatch_logs_type_created
    ON push_dispatch_logs (notification_type, created_at DESC);

-- Auto-update updated_at timestamp on push_subscriptions
CREATE OR REPLACE FUNCTION set_push_subscriptions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_push_subscriptions_updated_at ON push_subscriptions;
CREATE TRIGGER trg_push_subscriptions_updated_at
    BEFORE UPDATE ON push_subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION set_push_subscriptions_updated_at();

-- Enable Row Level Security (Service role bypasses RLS; public anon key gets zero direct access)
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE news_summary_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_dispatch_logs ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE push_subscriptions IS 'Stores Web Push API endpoints and encryption keys per browser/device (multi-device per user supported).';
COMMENT ON TABLE news_summary_cache IS 'Caches generated 2-3 bullet summaries for RSS articles to eliminate redundant processing.';
COMMENT ON TABLE push_dispatch_logs IS 'Audit and deduplication log for 7:00 AM IST daily digests and breaking news Web Push broadcasts.';
