import { NextRequest, NextResponse } from 'next/server';
import { bullionNewsService } from '@/lib/news/service';
import { verifyCronSecret } from '@/lib/push/security';
import { webPushService } from '@/lib/push/service';

export const dynamic = 'force-dynamic';

/**
 * GET / POST /api/push/breaking
 * Protected by CRON_SECRET. Evaluates latest RSS news with strict importance filtering,
 * cooldowns, and deduplication, and pushes immediately if genuinely breaking news is detected.
 */
async function handleBreakingCheck(request: NextRequest) {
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

    const result = await webPushService.checkAndSendBreakingNews(newsFeed.items, {
      force,
      dryRun,
    });

    return NextResponse.json({
      ...result,
      checkedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Breaking news check failed';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return handleBreakingCheck(request);
}

export async function POST(request: NextRequest) {
  return handleBreakingCheck(request);
}
