import { NextResponse } from 'next/server';
import { goldApiProvider } from '@/lib/bullion/providers/goldapi';
import { bullionNewsService } from '@/lib/news/service';
import { telegramService } from '@/lib/telegram/service';

/**
 * POST /api/notifications/test
 * Dispatches a real test Telegram message using configured server credentials
 */
export async function POST() {
  try {
    const hasToken = Boolean(process.env.TELEGRAM_BOT_TOKEN);
    const targetChatIds = telegramService.getTargetChatIds();

    if (!hasToken || targetChatIds.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Telegram credentials incomplete. Required: TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID (and optionally TELEGRAM_GROUP_CHAT_ID).',
          code: 'CREDENTIALS_MISSING',
        },
        { status: 400 }
      );
    }

    // Fetch latest rates and top bullion headlines in parallel (news never blocks prices)
    const [overview, newsFeed] = await Promise.all([
      goldApiProvider.getBullionPrices(false),
      bullionNewsService
        .getLatestNews({ limit: 10 })
        .catch(() => ({ items: [] })),
    ]);

    if (!overview.hasData) {
      return NextResponse.json(
        {
          success: false,
          error: 'Cannot send test alert: Unable to fetch bullion rates from GoldAPI.io.',
        },
        { status: 500 }
      );
    }

    // Force send test alert (bypasses date deduplication for testing)
    const result = await telegramService.sendDailyAlert(overview, {
      force: true,
      news: newsFeed.items,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error,
          preview: result.preview,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      messageId: result.messageId,
      recipient: telegramService.maskChatIds(targetChatIds),
      deliveries: result.deliveries,
      dispatchedAt: new Date().toISOString(),
      preview: result.preview,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      {
        success: false,
        error: `Test notification failed: ${msg}`,
      },
      { status: 500 }
    );
  }
}
