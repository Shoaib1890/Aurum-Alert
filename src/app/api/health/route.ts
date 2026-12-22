import { NextResponse } from 'next/server';
import { webPushService } from '@/lib/push/service';
import { pushRepository } from '@/lib/push/repository';
import { getConfiguredAiProviders } from '@/lib/ai/assistant';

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

  const isWebPushConfigured = webPushService.isConfigured();
  const activeAiChain = getConfiguredAiProviders();
  const aiSummarizer = process.env.GROQ_API_KEY
    ? 'groq-free-tier (with nvidia/openrouter/extractive fallback)'
    : process.env.NVIDIA_API_KEY
    ? 'nvidia-nemotron-free-tier (with extractive fallback)'
    : process.env.OPENROUTER_API_KEY
    ? 'openrouter-free-tier (with extractive fallback)'
    : process.env.GEMINI_API_KEY
    ? 'gemini-free-tier (with extractive fallback)'
    : 'extractive (zero-cost offline)';

  return NextResponse.json({
    status: 'ok',
    phase: '4-web-push-notifications',
    app: 'Daily Bullion Alert / Volta News',
    timezone: 'Asia/Kolkata (IST)',
    scheduledAlertTime: '07:00 AM IST',
    services: {
      goldApi: isGoldApiConfigured
        ? 'configured (Tier-3 Backup behind Official IBJA India & COMEX Live)'
        : 'optional (Using Official IBJA India + Unlimited COMEX Live)',
      failoverChain: 'IBJA India (AM/PM) -> COMEX Live (GC=F/SI=F + INR=X) -> GoldAPI.io -> gold-api.com',
      storage: process.env.VERCEL ? 'vercel_tmp (/tmp/aurum-alert)' : 'local_file (.data/bullion_snapshots.json)',
      supabase: isSupabaseConfigured ? 'configured' : 'deferred (free tier optional)',
      telegram: isTelegramConfigured ? 'configured' : 'unconfigured (Set TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID)',
      telegramGroup: isTelegramGroupConfigured ? 'configured' : 'optional (Set TELEGRAM_GROUP_CHAT_ID)',
      webPush: isWebPushConfigured
        ? `configured (${pushRepository.getStorageMode()})`
        : 'unconfigured (Set NEXT_PUBLIC_VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY)',
      newsSummarizer: aiSummarizer,
      aiAssistant: `${activeAiChain.join(' -> ')} (429 circuit-breaker failover, ₹0)`,
      cronWebhookAuth: isCronSecretConfigured ? 'configured' : 'unconfigured (Set CRON_SECRET for cron-job.org)',
    },
    timestamp: new Date().toISOString(),
  });
}
