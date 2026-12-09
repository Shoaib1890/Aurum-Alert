/**
 * Registers the Aurum Alert Telegram Bot Webhook + Slash Command Autocomplete Menu.
 *
 * Usage:
 *   npx tsx scripts/setup-telegram-webhook.ts https://aurumalert.vercel.app
 *
 * Reads TELEGRAM_BOT_TOKEN (and optional TELEGRAM_WEBHOOK_SECRET) from .env.local or process.env.
 */
import fs from 'fs';
import path from 'path';

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvLocal();

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const baseUrlArg = process.argv[2]?.trim() || 'https://aurumalert.vercel.app';
  const webhookUrl = `${baseUrlArg.replace(/\/+$/, '')}/api/telegram/webhook`;

  if (!botToken || botToken.includes('your-telegram-bot-token')) {
    console.error('❌ TELEGRAM_BOT_TOKEN is missing. Configure it in .env.local first.');
    process.exit(1);
  }

  console.log(`🔗 Registering Telegram webhook → ${webhookUrl}`);

  const webhookPayload: Record<string, unknown> = {
    url: webhookUrl,
    allowed_updates: ['message'],
    drop_pending_updates: true,
  };

  if (webhookSecret && !webhookSecret.includes('your-telegram-webhook-secret')) {
    webhookPayload.secret_token = webhookSecret;
    console.log('🔐 Attaching TELEGRAM_WEBHOOK_SECRET header verification.');
  }

  const setWebhookRes = await fetch(
    `https://api.telegram.org/bot${botToken}/setWebhook`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(webhookPayload),
    }
  );
  const webhookJson = await setWebhookRes.json();
  console.log('setWebhook response:', JSON.stringify(webhookJson, null, 2));

  // Register official slash-command autocomplete menu in Telegram clients
  const commands = [
    { command: 'gold', description: 'Live 24K & 22K Gold rates (10g)' },
    { command: 'silver', description: 'Live Fine Silver 999 rate (1kg)' },
    { command: 'rates', description: 'Quick Gold + Silver snapshot' },
    { command: 'news', description: 'Top India gold & silver headlines' },
    { command: 'calc', description: 'Calculate spot or retail bill (e.g. /calc 10g 22k 12%)' },
    { command: 'alert', description: 'Set price target (e.g. /alert 24k below 110000)' },
    { command: 'alerts', description: 'List your active price targets' },
    { command: 'delalert', description: 'Delete a price target by ID' },
    { command: 'help', description: 'Show all Aurum Alert bot commands' },
  ];

  const setCommandsRes = await fetch(
    `https://api.telegram.org/bot${botToken}/setMyCommands`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ commands }),
    }
  );
  const commandsJson = await setCommandsRes.json();
  console.log('setMyCommands response:', JSON.stringify(commandsJson, null, 2));

  if (!webhookJson.ok || !commandsJson.ok) {
    process.exit(1);
  }
  console.log('✅ Telegram interactive bot webhook & command menu registered successfully!');
}

main().catch((err) => {
  console.error('❌ Webhook setup failed:', err);
  process.exit(1);
});
