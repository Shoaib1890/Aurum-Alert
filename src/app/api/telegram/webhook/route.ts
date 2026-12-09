import { NextRequest, NextResponse } from 'next/server';
import { goldApiProvider } from '@/lib/bullion/providers/goldapi';
import { bullionNewsService } from '@/lib/news/service';
import { priceAlertStore } from '@/lib/alerts/store';
import { telegramService } from '@/lib/telegram/service';
import {
  executeTelegramCommand,
  parseTelegramCommand,
} from '@/lib/telegram/commands';

export const dynamic = 'force-dynamic';

interface TelegramUpdate {
  update_id?: number;
  message?: {
    message_id: number;
    text?: string;
    chat?: {
      id: number;
      type?: string;
      title?: string;
    };
    from?: {
      is_bot?: boolean;
      first_name?: string;
    };
  };
}

/**
 * POST /api/telegram/webhook
 * Receives live updates from Telegram Bot API for interactive commands
 * (/gold, /silver, /rates, /news, /calc, /alert, /alerts, /delalert, /help)
 * across both personal DMs and the Aurum Alerts group chat.
 */
export async function POST(request: NextRequest) {
  try {
    // Optional secret-token verification when TELEGRAM_WEBHOOK_SECRET is configured
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (expectedSecret && !expectedSecret.includes('your-telegram-webhook-secret')) {
      const incomingSecret = request.headers
        .get('x-telegram-bot-api-secret-token')
        ?.trim();
      if (incomingSecret !== expectedSecret) {
        return NextResponse.json(
          { ok: false, error: 'Invalid Telegram webhook secret token' },
          { status: 401 }
        );
      }
    }

    const update = (await request.json().catch(() => null)) as TelegramUpdate | null;
    const message = update?.message;

    // Ignore non-text updates, bot messages, and ordinary non-command group chatter
    if (!message?.text || !message.chat?.id || message.from?.is_bot) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const parsed = parseTelegramCommand(message.text);
    if (!parsed) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const chatId = String(message.chat.id);
    const replyText = await executeTelegramCommand(parsed, chatId, {
      getOverview: () => goldApiProvider.getBullionPrices(false),
      getNews: async () => (await bullionNewsService.getLatestNews({ limit: 10 })).items,
      listAlerts: (cid) => priceAlertStore.listAlerts(cid),
      createAlert: (input) => priceAlertStore.createAlert(input),
      deleteAlert: (id) => priceAlertStore.deleteAlert(id),
    });

    await telegramService.sendTextMessage(chatId, replyText, {
      replyToMessageId: message.message_id,
    });

    return NextResponse.json({ ok: true, handled: parsed.type });
  } catch (err: unknown) {
    // Return 200 to Telegram so malformed updates don't trigger infinite retry loops
    console.error('[Telegram Webhook] Error handling update:', err);
    return NextResponse.json({ ok: true, handled: false });
  }
}

/**
 * GET /api/telegram/webhook
 * Lightweight diagnostic check so you can confirm the webhook route is deployed.
 */
export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: '/api/telegram/webhook',
    supportedCommands: [
      '/gold',
      '/silver',
      '/rates',
      '/news',
      '/calc',
      '/alert',
      '/alerts',
      '/delalert',
      '/help',
    ],
    secretProtected: Boolean(
      process.env.TELEGRAM_WEBHOOK_SECRET &&
        !process.env.TELEGRAM_WEBHOOK_SECRET.includes('your-telegram-webhook-secret')
    ),
  });
}
