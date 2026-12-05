import { NextRequest, NextResponse } from 'next/server';
import { bullionNewsService } from '@/lib/news/service';

/**
 * GET /api/news?category=all|gold|silver&limit=16&refresh=true
 * Free, server-side aggregated Gold & Silver bullion market headlines (Google News RSS)
 */
export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const rawCategory = params.get('category') || 'all';
    const category =
      rawCategory === 'gold' || rawCategory === 'silver' ? rawCategory : 'all';
    const limit = Math.min(Math.max(parseInt(params.get('limit') || '16', 10) || 16, 1), 30);
    const forceRefresh = params.get('refresh') === 'true';

    const feed = await bullionNewsService.getLatestNews({
      category,
      limit,
      forceRefresh,
    });

    return NextResponse.json({
      success: true,
      category,
      count: feed.items.length,
      items: feed.items,
      updatedAt: feed.updatedAt,
      isCached: feed.isCached,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to fetch bullion news';
    return NextResponse.json(
      {
        success: false,
        items: [],
        error: msg,
      },
      { status: 500 }
    );
  }
}
