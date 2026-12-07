import { NextRequest, NextResponse } from 'next/server';
import { fetchComexHistory } from '@/lib/bullion/providers/comex-fallback';
import { localBullionStorage } from '@/lib/bullion/storage/local-storage';
import { MetalType } from '@/types/bullion';

/**
 * GET /api/prices/history?metal=gold_24k&limit=30
 * Serves REAL historical daily/weekly COMEX candles converted to INR (7D / 1M / 3M / 1Y),
 * with local snapshot storage as backup.
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const rawMetal = searchParams.get('metal');
    const metal: MetalType =
      rawMetal === 'gold_22k' || rawMetal === 'silver' ? rawMetal : 'gold_24k';
    const limit = parseInt(searchParams.get('limit') || '30', 10) || 30;

    // 1. Primary: Real historical COMEX candles converted to INR
    let history = await fetchComexHistory(metal, limit);
    let source = 'COMEX Historical Candles (INR)';

    // 2. Fallback: Local recorded snapshots if upstream history is temporarily unavailable
    if (history.length < 2) {
      history = await localBullionStorage.getHistoricalData(metal, limit);
      source = 'Local Recorded Snapshots';
    }

    return NextResponse.json({
      success: true,
      metal,
      source,
      data: history,
      count: history.length,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json(
      {
        success: false,
        data: [],
        error: `Failed to retrieve historical bullion data: ${message}`,
      },
      { status: 500 }
    );
  }
}
