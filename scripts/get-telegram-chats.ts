import fs from 'fs';
import path from 'path';

// Load .env.local without exposing any tokens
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

interface TelegramChatInfo {
  id: number;
  type: string;
  title?: string;
  username?: string;
  first_name?: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    chat: TelegramChatInfo;
    text?: string;
  };
  my_chat_member?: {
    chat: TelegramChatInfo;
    new_chat_member?: {
      status?: string;
    };
  };
  channel_post?: {
    chat: TelegramChatInfo;
  };
}

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    console.error('❌ TELEGRAM_BOT_TOKEN is not set in .env.local');
    process.exit(1);
  }

  console.log('Fetching recent Telegram chats seen by your bot...\n');

  const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
  if (!res.ok) {
    console.error(`❌ Telegram getUpdates failed: HTTP ${res.status} ${res.statusText}`);
    process.exit(1);
  }

  const data = (await res.json()) as {
    ok: boolean;
    result?: TelegramUpdate[];
    description?: string;
  };

  if (!data.ok || !data.result) {
    console.error(`❌ Telegram API error: ${data.description || 'Unknown error'}`);
    process.exit(1);
  }

  const chats = new Map<
    number,
    { id: number; type: string; name: string }
  >();

  for (const update of data.result) {
    const chat =
      update.message?.chat ||
      update.my_chat_member?.chat ||
      update.channel_post?.chat;

    if (chat) {
      const name =
        chat.title ||
        chat.username ||
        chat.first_name ||
        'Unnamed Chat';
      chats.set(chat.id, { id: chat.id, type: chat.type, name });
    }
  }

  if (chats.size === 0) {
    console.log('⚠️  No recent chats found.');
    console.log('Next steps:');
    console.log('  1. Add your bot to your new Telegram Group.');
    console.log('  2. Send a message inside the group (e.g. "/start" or "hello").');
    console.log('  3. Run this command again: npx tsx scripts/get-telegram-chats.ts');
    return;
  }

  console.log('Discovered Telegram Chats:');
  console.log('------------------------------------------------------------');
  for (const chat of chats.values()) {
    const label =
      chat.type === 'group' || chat.type === 'supergroup'
        ? 'GROUP (use as TELEGRAM_GROUP_CHAT_ID)'
        : chat.type === 'channel'
        ? 'CHANNEL (use as TELEGRAM_GROUP_CHAT_ID)'
        : 'PRIVATE DM (use as TELEGRAM_CHAT_ID)';
    console.log(`• Name    : ${chat.name}`);
    console.log(`  Type    : ${chat.type} — ${label}`);
    console.log(`  Chat ID : ${chat.id}`);
    console.log('------------------------------------------------------------');
  }
}

main().catch((err) => {
  console.error('❌ Error fetching Telegram chats:', err instanceof Error ? err.message : err);
  process.exit(1);
});
