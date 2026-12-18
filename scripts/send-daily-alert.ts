import fs from 'fs';
import path from 'path';
import { goldApiProvider } from '../src/lib/bullion/providers/goldapi';
import { bullionNewsService } from '../src/lib/news/service';
import { telegramService } from '../src/lib/telegram/service';
import { webPushService } from '../src/lib/push/service';
import type { PushBroadcastResult } from '../src/lib/push/types';

// In local execution, load .env.local if present
const envPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const [k, ...v] = trimmed.split('=');
      if (!process.env[k.trim()]) {
        process.env[k.trim()] = v.join('=').trim();
      }
    }
  }
}

async function main() {
  console.log('====================================================');
  console.log('AURUM ALERT — 7:00 AM IST TELEGRAM DISPATCH RUNNER');
  console.log('====================================================');
  console.log(`Execution Time: ${new Date().toISOString()} (UTC)`);

  const args = process.argv.slice(2);
  const isForce = args.includes('--force');
  const isDryRun = args.includes('--dry-run');

  if (isDryRun) {
    console.log('Mode: DRY RUN (Testing message format without API dispatch)');
  }
  if (isForce) {
    console.log('Mode: FORCE DISPATCH (Bypassing same-day deduplication check)');
  }

  // Step 1: Retrieve latest bullion prices via GoldAPI provider
  console.log('\n[1/3] Fetching latest bullion benchmark prices...');
  const overview = await goldApiProvider.getBullionPrices(false);

  if (!overview.hasData) {
    console.error('❌ Failed to retrieve bullion rates:', overview.error);
    process.exit(1);
  }

  console.log('✓ Successfully retrieved bullion prices:');
  console.log(`  • 24K Gold (10g): ₹${overview.rates.gold_24k.price?.toLocaleString('en-IN')}`);
  console.log(`  • 22K Gold (10g): ₹${overview.rates.gold_22k.price?.toLocaleString('en-IN')}`);
  console.log(`  • Silver (1kg): ₹${overview.rates.silver.price?.toLocaleString('en-IN')}`);

  // Step 2: Validate Telegram credentials unless in dry-run
  if (!isDryRun) {
    console.log('\n[2/3] Checking Telegram Bot API credentials...');
    const hasToken = Boolean(process.env.TELEGRAM_BOT_TOKEN);
    const targetChatIds = telegramService.getTargetChatIds();

    if (!hasToken || targetChatIds.length === 0) {
      console.error('❌ Telegram credentials missing:');
      if (!hasToken) console.error('  - TELEGRAM_BOT_TOKEN is not set');
      if (targetChatIds.length === 0) {
        console.error('  - TELEGRAM_CHAT_ID / TELEGRAM_GROUP_CHAT_ID is not set');
      }
      process.exit(1);
    }

    const maskedChats = telegramService.maskChatIds(targetChatIds);
    console.log(`✓ Telegram credentials detected. Target Chat IDs (${targetChatIds.length}): ${maskedChats}`);
  }

  // Step 3: Fetch top bullion headlines (non-blocking) & dispatch message
  console.log('\n[3/3] Fetching top bullion headlines & executing Telegram dispatch...');
  const newsFeed = await bullionNewsService
    .getLatestNews({ limit: 10 })
    .catch(() => ({ items: [] }));
  if (newsFeed.items.length > 0) {
    console.log(`✓ Attached ${newsFeed.items.length} live bullion headlines.`);
  }

  const [result, pushResult] = await Promise.all([
    telegramService.sendDailyAlert(overview, {
      force: isForce,
      dryRun: isDryRun,
      news: newsFeed.items,
    }),
    webPushService
      .sendDailyNewsDigest(newsFeed.items, {
        force: isForce,
        dryRun: isDryRun,
      })
      .catch((err: unknown): PushBroadcastResult => ({
        success: false,
        status: 'unconfigured',
        notificationType: 'daily_digest',
        storageMode: 'local_file',
        totalSubscriptions: 0,
        deliveredCount: 0,
        failedCount: 0,
        expiredRemovedCount: 0,
        articleIds: [],
        error: err instanceof Error ? err.message : 'Web Push error',
      })),
  ]);

  if (result.status === 'dry_run') {
    console.log('\n✅ Dry run complete. Formatted Telegram Message Preview:');
    console.log('----------------------------------------------------');
    console.log(result.preview);
    console.log('----------------------------------------------------');
    if (pushResult.payloads && pushResult.payloads.length > 0) {
      console.log(
        `\n📱 Web Push 7:00 AM Individual Cards Preview (${pushResult.payloads.length} separate notifications):`
      );
      pushResult.payloads.forEach((card, idx) => {
        console.log(`--- Notification #${idx + 1} ---`);
        console.log(`Title: ${card.title}`);
        console.log(card.body);
      });
      console.log('----------------------------------------------------');
    }
    return;
  }

  console.log(
    `\n📱 Web Push Digest Status: ${pushResult.status} (delivered: ${pushResult.deliveredCount}/${pushResult.totalSubscriptions}, expired removed: ${pushResult.expiredRemovedCount})`
  );
  if (pushResult.error) {
    console.log(`   Web Push note: ${pushResult.error}`);
  }

  if (result.status === 'skipped_duplicate') {
    console.log('\n⚠️ Dispatch Skipped: An alert has already been sent for today in IST.');
    console.log(`Detail: ${result.error}`);
    return;
  }

  if (!result.success) {
    console.error('\n❌ Telegram dispatch failed:');
    console.error(`Error: ${result.error}`);
    process.exit(1);
  }

  console.log('\n✅ Telegram notification successfully dispatched!');
  console.log(`Message ID: ${result.messageId}`);
}

main().catch((err) => {
  console.error('\n❌ Fatal error in dispatch runner:', err);
  process.exit(1);
});
