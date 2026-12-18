import { NextRequest, NextResponse } from 'next/server';
import { goldApiProvider } from '@/lib/bullion/providers/goldapi';
import { bullionNewsService } from '@/lib/news/service';
import { telegramService } from '@/lib/telegram/service';
import { webPushService } from '@/lib/push/service';
import type { PushBroadcastResult } from '@/lib/push/types';

/**
 * Shared handler for GET and POST /api/notifications/dispatch
 * Triggered daily at 07:00 AM IST sharp by cron-job.org.
 * Protected by CRON_SECRET via either:
 *   - Authorization: Bearer <CRON_SECRET> header (recommended)
 *   - ?secret=<CRON_SECRET> query parameter
 */
async function handleDispatch(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    const authHeader = request.headers.get('authorization')?.trim();
    const querySecret = request.nextUrl.searchParams.get('secret')?.trim();

    if (!cronSecret || cronSecret.includes('your-random-cron-secret')) {
      return NextResponse.json(
        {
          success: false,
          error:
            'CRON_SECRET is not configured on the server. Set CRON_SECRET in Vercel Environment Variables to authorize scheduled broadcasts.',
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

    const force = request.nextUrl.searchParams.get('force') === 'true';
    const dryRun = request.nextUrl.searchParams.get('dry_run') === 'true';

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
          error: overview.error || 'Unable to retrieve bullion prices',
        },
        { status: 500 }
      );
    }

    const [telegramResult, webPushResult] = await Promise.all([
      telegramService.sendDailyAlert(overview, {
        force,
        dryRun,
        news: newsFeed.items,
      }),
      webPushService
        .sendDailyNewsDigest(newsFeed.items, {
          force,
          dryRun,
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
          error: err instanceof Error ? err.message : 'Web Push dispatch error',
        })),
    ]);

    const overallSuccess =
      telegramResult.success ||
      (webPushResult.success && webPushResult.status === 'sent');

    return NextResponse.json(
      {
        ...telegramResult,
        webPush: {
          success: webPushResult.success,
          status: webPushResult.status,
          storageMode: webPushResult.storageMode,
          totalSubscriptions: webPushResult.totalSubscriptions,
          deliveredCount: webPushResult.deliveredCount,
          failedCount: webPushResult.failedCount,
          expiredRemovedCount: webPushResult.expiredRemovedCount,
          articleIds: webPushResult.articleIds,
          storiesDispatched: webPushResult.payloads?.length ?? webPushResult.articleIds.length,
          ...(webPushResult.payloads && dryRun ? { previews: webPushResult.payloads } : {}),
          ...(webPushResult.error ? { error: webPushResult.error } : {}),
        },
        dispatchedAt: new Date().toISOString(),
        timezone: 'Asia/Kolkata (IST)',
      },
      { status: overallSuccess ? 200 : 502 }
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: `Daily dispatch failure: ${msg}` },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return handleDispatch(request);
}

export async function POST(request: NextRequest) {
  return handleDispatch(request);
}
