import { NextRequest, NextResponse } from 'next/server';
import { bullionNewsService } from '@/lib/news/service';
import { verifyCronSecret } from '@/lib/push/security';
import { webPushService } from '@/lib/push/service';

export const dynamic = 'force-dynamic';

/**
 * GET / POST /api/push/drop
 * Protected by CRON_SECRET.
 * Sends 1 fresh, single-story news notification from time to time during active IST hours
 * (08:00–22:00 IST) with randomized natural spacing (90–180 min), strict 24h deduplication,
 * and immediate priority for genuine breaking stories.
 *
 * Optional query params:
 *   - ?force=true   -> Bypass time/cooldown window and send 1 unseen story immediately
 *   - ?dry_run=true -> Preview candidate payload without sending
 */
async function handleNewsDrop(request: NextRequest) {
  const auth = verifyCronSecret(request);
  if (!auth.configured) {
    return NextResponse.json(
      { success: false, error: 'CRON_SECRET is not configured on the server.' },
      { status: 500 }
    );
  }
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Invalid CRON_SECRET' },
      { status: 401 }
    );
  }

  try {
    const force = request.nextUrl.searchParams.get('force') === 'true';
    const dryRun = request.nextUrl.searchParams.get('dry_run') === 'true';

    const newsFeed = await bullionNewsService.getLatestNews({
      limit: 16,
      forceRefresh: true,
    });

    const result = await webPushService.sendPeriodicNewsDrop(newsFeed.items, {
      force,
      dryRun,
    });

    return NextResponse.json({
      ...result,
      checkedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Periodic news drop failed';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return handleNewsDrop(request);
}

export async function POST(request: NextRequest) {
  return handleNewsDrop(request);
}
