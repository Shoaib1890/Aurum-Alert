import { NextRequest, NextResponse } from 'next/server';
import { goldApiProvider } from '@/lib/bullion/providers/goldapi';
import { priceAlertStore } from '@/lib/alerts/store';
import { evaluateAllAlerts, formatPriceTargetHitMessage } from '@/lib/alerts/evaluator';
import { telegramService } from '@/lib/telegram/service';
import { bullionNewsService } from '@/lib/news/service';
import { webPushService } from '@/lib/push/service';

export const dynamic = 'force-dynamic';

/**
 * Evaluates all active custom price-target alerts against live bullion spot rates
 * and dispatches Telegram notifications whenever a target threshold is crossed.
 *
 * Designed to be triggered:
 *   1. Periodically (e.g., every 15–30 minutes) via cron-job.org with Authorization: Bearer <CRON_SECRET>
 *   2. On-demand from the Aurum Alert dashboard ("Check Targets Now") via POST { source: 'dashboard' }
 */
async function handleAlertCheck(request: NextRequest) {
  try {
    const isDashboardManualCheck =
      request.method === 'POST' &&
      request.headers.get('x-aurum-source') === 'dashboard';

    if (!isDashboardManualCheck) {
      const cronSecret = process.env.CRON_SECRET?.trim();
      const authHeader = request.headers.get('authorization')?.trim();
      const querySecret = request.nextUrl.searchParams.get('secret')?.trim();

      if (!cronSecret || cronSecret.includes('your-random-cron-secret')) {
        return NextResponse.json(
          {
            success: false,
            error: 'CRON_SECRET is not configured on the server.',
          },
          { status: 500 }
        );
      }

      const isAuthorized =
        authHeader === `Bearer ${cronSecret}` || querySecret === cronSecret;

      if (!isAuthorized) {
        return NextResponse.json(
          { success: false, error: 'Unauthorized: Invalid CRON_SECRET' },
          { status: 401 }
        );
      }
    }

    // On scheduled cron runs, evaluate Breaking News + Periodic Single-Story News Drops (non-blocking)
    let newsDropResult: {
      mode?: string;
      status: string;
      deliveredCount: number;
      skippedReason?: string;
      articleIds: string[];
    } | null = null;

    if (!isDashboardManualCheck && webPushService.isConfigured()) {
      try {
        const newsFeed = await bullionNewsService.getLatestNews({ limit: 16 });
        const drop = await webPushService.sendPeriodicNewsDrop(newsFeed.items);
        newsDropResult = {
          mode: drop.mode,
          status: drop.status,
          deliveredCount: drop.deliveredCount,
          skippedReason: drop.skippedReason,
          articleIds: drop.articleIds,
        };
      } catch (err) {
        console.warn('[AlertCheck] Periodic news drop skipped due to error:', err);
      }
    }

    const alerts = await priceAlertStore.listAlerts();
    const activeAlerts = alerts.filter((a) => a.active && !a.triggeredAt);

    if (activeAlerts.length === 0) {
      return NextResponse.json({
        success: true,
        checkedCount: 0,
        triggeredCount: 0,
        storageMode: priceAlertStore.getStorageMode(),
        checkedAt: new Date().toISOString(),
        results: [],
        ...(newsDropResult ? { newsDrop: newsDropResult } : {}),
      });
    }

    const overview = await goldApiProvider.getBullionPrices(false);
    if (!overview.hasData) {
      return NextResponse.json(
        {
          success: false,
          error: overview.error || 'Unable to retrieve live bullion prices for alert evaluation.',
        },
        { status: 502 }
      );
    }

    const matches = evaluateAllAlerts(activeAlerts, overview);
    const defaultChats = telegramService.getTargetChatIds();
    const triggeredMap = new Map<string, number>();

    const results: Array<{
      alertId: string;
      metal: string;
      targetPrice: number;
      currentPrice: number;
      deliveredCount: number;
      errors?: string[];
    }> = [];

    for (const match of matches) {
      const recipients = match.alert.chatId ? [match.alert.chatId] : defaultChats;
      const message = formatPriceTargetHitMessage(match);
      const errors: string[] = [];
      let deliveredCount = 0;

      for (const chatId of recipients) {
        const sendRes = await telegramService.sendTextMessage(chatId, message);
        if (sendRes.success) {
          deliveredCount++;
        } else if (sendRes.error) {
          errors.push(sendRes.error);
        }
      }

      if (deliveredCount > 0) {
        triggeredMap.set(match.alert.id, match.currentPrice);
      }

      results.push({
        alertId: match.alert.id,
        metal: match.alert.metal,
        targetPrice: match.alert.targetPrice,
        currentPrice: match.currentPrice,
        deliveredCount,
        ...(errors.length > 0 ? { errors } : {}),
      });
    }

    if (triggeredMap.size > 0) {
      await priceAlertStore.markTriggered(triggeredMap);
    }

    return NextResponse.json({
      success: true,
      checkedCount: activeAlerts.length,
      triggeredCount: triggeredMap.size,
      storageMode: priceAlertStore.getStorageMode(),
      checkedAt: new Date().toISOString(),
      results,
      ...(newsDropResult ? { newsDrop: newsDropResult } : {}),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Alert evaluation failed';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return handleAlertCheck(request);
}

export async function POST(request: NextRequest) {
  return handleAlertCheck(request);
}
