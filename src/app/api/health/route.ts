import { NextResponse } from 'next/server';

export async function GET() {
  const isGoldApiConfigured = Boolean(
    process.env.GOLDAPI_API_KEY &&
      !process.env.GOLDAPI_API_KEY.includes('your-key-here')
  );

  const isTelegramConfigured = Boolean(
    process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID
  );

  const isTelegramGroupConfigured = Boolean(
    process.env.TELEGRAM_GROUP_CHAT_ID &&
      !process.env.TELEGRAM_GROUP_CHAT_ID.includes('your-')
  );

  const isCronSecretConfigured = Boolean(
    process.env.CRON_SECRET &&
      !process.env.CRON_SECRET.includes('your-random-cron-secret')
  );

  const isSupabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  return NextResponse.json({
    status: 'ok',
    phase: '3-telegram-group-cron',
    app: 'Daily Bullion Alert',
    timezone: 'Asia/Kolkata (IST)',
    scheduledAlertTime: '07:00 AM IST',
    services: {
      goldApi: isGoldApiConfigured
        ? 'configured (Tier-1 Primary, auto-failover to COMEX & Gold-API)'
        : 'unconfigured (Using Unlimited Tier-2 COMEX Live)',
      failoverChain: 'GoldAPI.io -> COMEX Live (GC=F/SI=F + INR=X) -> gold-api.com',
      storage: process.env.VERCEL ? 'vercel_tmp (/tmp/aurum-alert)' : 'local_file (.data/bullion_snapshots.json)',
      supabase: isSupabaseConfigured ? 'configured' : 'deferred (free tier optional)',
      telegram: isTelegramConfigured ? 'configured' : 'unconfigured (Set TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID)',
      telegramGroup: isTelegramGroupConfigured ? 'configured' : 'optional (Set TELEGRAM_GROUP_CHAT_ID)',
      cronWebhookAuth: isCronSecretConfigured ? 'configured' : 'unconfigured (Set CRON_SECRET for cron-job.org)',
    },
    timestamp: new Date().toISOString(),
  });
}
