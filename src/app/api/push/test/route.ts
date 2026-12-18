import { NextRequest, NextResponse } from 'next/server';
import { bullionNewsService } from '@/lib/news/service';
import {
  checkRateLimit,
  getClientIp,
  validatePushEndpoint,
  verifyCronSecret,
  verifySameOriginRequest,
} from '@/lib/push/security';
import { webPushService } from '@/lib/push/service';

export const dynamic = 'force-dynamic';

/**
 * POST /api/push/test
 * - Browser user flow: sends a test push ONLY to the caller's own verified subscription `endpoint`.
 * - Admin flow (Bearer CRON_SECRET + { broadcast: true }): sends a forced daily digest test to all subscribers.
 */
export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { success: false, error: 'Cross-origin test requests are not allowed.' },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(`push:test:${getClientIp(request)}`, 6, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: 'Rate limit reached. Please wait a minute before testing again.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const newsFeed = await bullionNewsService
      .getLatestNews({ limit: 10 })
      .catch(() => ({ items: [] }));

    if (body.broadcast === true) {
      const auth = verifyCronSecret(request);
      if (!auth.authorized) {
        return NextResponse.json(
          { success: false, error: 'Unauthorized: CRON_SECRET required for broadcast tests.' },
          { status: 401 }
        );
      }

      const result = await webPushService.sendDailyNewsDigest(newsFeed.items, {
        force: true,
        dryRun: body.dryRun === true,
      });

      return NextResponse.json(result, { status: result.success ? 200 : 500 });
    }

    const epCheck = validatePushEndpoint(body.endpoint);
    if (!epCheck.valid || !epCheck.value) {
      return NextResponse.json(
        { success: false, error: epCheck.error },
        { status: 400 }
      );
    }

    const result = await webPushService.sendTestNotificationToEndpoint(
      epCheck.value,
      newsFeed.items
    );

    const statusCode =
      result.status === 'unconfigured'
        ? 503
        : result.status === 'no_subscriptions'
        ? 404
        : result.success
        ? 200
        : 502;

    return NextResponse.json(result, { status: statusCode });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Test push failed';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
