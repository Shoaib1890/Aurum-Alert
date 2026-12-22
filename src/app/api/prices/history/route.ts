import { NextRequest, NextResponse } from 'next/server';
import { fetchComexHistory } from '@/lib/bullion/providers/comex-fallback';
import { goldApiProvider } from '@/lib/bullion/providers/goldapi';
import { localBullionStorage } from '@/lib/bullion/storage/local-storage';
import { MetalType, PriceDisplayMode } from '@/types/bullion';

/**
 * GET /api/prices/history?metal=gold_24k&limit=30&mode=india_gst|ibja_ex_gst|global_spot
 * Serves REAL historical daily/weekly COMEX candles converted to INR (7D / 1M / 3M / 1Y),
 * scaled by live IBJA India Landed Parity (and optional 3% GST) so charts align with
 * real Indian domestic rates.
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const rawMetal = searchParams.get('metal');
    const metal: MetalType =
      rawMetal === 'gold_22k' || rawMetal === 'silver' ? rawMetal : 'gold_24k';
    const limit = parseInt(searchParams.get('limit') || '30', 10) || 30;
    const rawMode = searchParams.get('mode');
    const mode: PriceDisplayMode =
      rawMode === 'ibja_ex_gst' || rawMode === 'global_spot'
        ? rawMode
        : 'india_gst';

    // 1. Fetch real historical COMEX candles + live IBJA parity in parallel
    const [rawHistory, liveOverview] = await Promise.all([
      fetchComexHistory(metal, limit),
      goldApiProvider.getBullionPrices(false).catch(() => null),
    ]);

    let history = rawHistory;
    let source = 'COMEX Historical Candles (INR)';

    if (history.length >= 2) {
      const parityRatio =
        liveOverview?.pricingBasis?.basis === 'ibja_india'
          ? liveOverview.pricingBasis.indiaParityRatio[metal] ?? 1
          : 1;
      const gstMultiplier = mode === 'india_gst' ? 1.03 : 1;
      const multiplier = mode === 'global_spot' ? 1 : parityRatio * gstMultiplier;

      if (multiplier !== 1) {
        history = history.map((pt) => ({
          ...pt,
          price: Math.round(pt.price * multiplier),
        }));
      }

      // Anchor latest point to today's exact live display price so curve meets the hero readout cleanly
      const liveBase = liveOverview?.rates[metal]?.price;
      const liveGlobal = liveOverview?.pricingBasis?.globalSpot[metal];
      const liveDisplay =
        mode === 'global_spot'
          ? liveGlobal ?? liveBase
          : liveBase
          ? Math.round(liveBase * gstMultiplier)
          : null;

      if (liveDisplay && history.length > 0) {
        history[history.length - 1] = {
          ...history[history.length - 1],
          price: liveDisplay,
        };
      }

      source =
        mode === 'global_spot'
          ? 'COMEX Historical Candles (Global Spot INR)'
          : mode === 'ibja_ex_gst'
          ? 'IBJA India Parity Historical Trajectory (Ex-GST)'
          : 'India Domestic Retail Historical Trajectory (Incl. 3% GST)';
    }

    // 2. Fallback: Local recorded snapshots if upstream history is temporarily unavailable
    if (history.length < 2) {
      history = await localBullionStorage.getHistoricalData(metal, limit);
      source = 'Local Recorded Snapshots';
    }

    return NextResponse.json({
      success: true,
      metal,
      mode,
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
