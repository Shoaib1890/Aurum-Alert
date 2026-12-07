import { BullionOverview, BullionRate, HistoricalDataPoint, MetalType } from '@/types/bullion';

const TROY_OUNCE_IN_GRAMS = 31.1034768;
const FETCH_TIMEOUT_MS = 6000;

interface YahooChartMeta {
  regularMarketPrice?: number;
  chartPreviousClose?: number;
  previousClose?: number;
  regularMarketTime?: number;
}

interface YahooChartResult {
  meta?: YahooChartMeta;
  timestamp?: number[];
  indicators?: {
    quote?: Array<{
      close?: Array<number | null>;
    }>;
  };
}

interface YahooChartResponse {
  chart?: {
    result?: YahooChartResult[];
    error?: { description?: string } | null;
  };
}

async function fetchJsonWithTimeout<T>(
  url: string,
  revalidateSeconds: number = 300
): Promise<T | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AurumAlert/2.0)',
        Accept: 'application/json',
      },
      signal: controller.signal,
      next: { revalidate: revalidateSeconds },
    });

    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Tier 2 Provider: Live COMEX Gold (GC=F) & Silver (SI=F) + Live USD/INR (INR=X)
 * 100% free, unlimited, no API key required, with official prior session close.
 */
export async function fetchComexOverview(
  fallbackNote?: string
): Promise<BullionOverview | null> {
  const [goldJson, silverJson, inrJson] = await Promise.all([
    fetchJsonWithTimeout<YahooChartResponse>(
      'https://query1.finance.yahoo.com/v8/finance/chart/GC%3DF?interval=1d&range=2d',
      300
    ),
    fetchJsonWithTimeout<YahooChartResponse>(
      'https://query1.finance.yahoo.com/v8/finance/chart/SI%3DF?interval=1d&range=2d',
      300
    ),
    fetchJsonWithTimeout<YahooChartResponse>(
      'https://query1.finance.yahoo.com/v8/finance/chart/INR%3DX?interval=1d&range=2d',
      300
    ),
  ]);

  const gMeta = goldJson?.chart?.result?.[0]?.meta;
  const sMeta = silverJson?.chart?.result?.[0]?.meta;
  const fxMeta = inrJson?.chart?.result?.[0]?.meta;

  const goldUsd = gMeta?.regularMarketPrice;
  const silverUsd = sMeta?.regularMarketPrice;
  const inrRate = fxMeta?.regularMarketPrice;

  if (!goldUsd || !silverUsd || !inrRate || goldUsd <= 0 || silverUsd <= 0 || inrRate <= 0) {
    return null;
  }

  const goldPrevUsd = gMeta.chartPreviousClose ?? gMeta.previousClose ?? goldUsd;
  const silverPrevUsd = sMeta.chartPreviousClose ?? sMeta.previousClose ?? silverUsd;
  const inrPrevRate = fxMeta.chartPreviousClose ?? fxMeta.previousClose ?? inrRate;

  const goldTimeISO = gMeta.regularMarketTime
    ? new Date(gMeta.regularMarketTime * 1000).toISOString()
    : new Date().toISOString();
  const silverTimeISO = sMeta.regularMarketTime
    ? new Date(sMeta.regularMarketTime * 1000).toISOString()
    : goldTimeISO;

  // Unrounded INR conversions for accurate percentage deltas
  const g24Raw = ((goldUsd * inrRate) / TROY_OUNCE_IN_GRAMS) * 10;
  const g24PrevRaw = ((goldPrevUsd * inrPrevRate) / TROY_OUNCE_IN_GRAMS) * 10;
  const gold24kPer10g = Math.round(g24Raw);
  const gold24kPrev10g = Math.round(g24PrevRaw);
  const gold24kChange = gold24kPer10g - gold24kPrev10g;
  const gold24kPct =
    g24PrevRaw > 0
      ? Math.round(((g24Raw - g24PrevRaw) / g24PrevRaw) * 10000) / 100
      : 0;

  const g22Raw = g24Raw * (22 / 24);
  const g22PrevRaw = g24PrevRaw * (22 / 24);
  const gold22kPer10g = Math.round(g22Raw);
  const gold22kPrev10g = Math.round(g22PrevRaw);
  const gold22kChange = gold22kPer10g - gold22kPrev10g;
  const gold22kPct =
    g22PrevRaw > 0
      ? Math.round(((g22Raw - g22PrevRaw) / g22PrevRaw) * 10000) / 100
      : 0;

  const sRaw = ((silverUsd * inrRate) / TROY_OUNCE_IN_GRAMS) * 1000;
  const sPrevRaw = ((silverPrevUsd * inrPrevRate) / TROY_OUNCE_IN_GRAMS) * 1000;
  const silverPerKg = Math.round(sRaw);
  const silverPrevKg = Math.round(sPrevRaw);
  const silverChange = silverPerKg - silverPrevKg;
  const silverPct =
    sPrevRaw > 0
      ? Math.round(((sRaw - sPrevRaw) / sPrevRaw) * 10000) / 100
      : 0;

  const sourceNotice =
    'International COMEX Benchmark Converted to INR (Live USD/INR) — Not Official IBJA Domestic Retail Rates';

  const rates: Record<MetalType, BullionRate> = {
    gold_24k: {
      metalType: 'gold_24k',
      metalName: '24 Karat Fine Gold',
      purity: '99.9% Pure (COMEX Spot in INR)',
      price: gold24kPer10g,
      currency: 'INR',
      unit: '10g',
      changeAmount: gold24kChange,
      changePercentage: gold24kPct,
      previousClose: gold24kPrev10g,
      tradingDate: goldTimeISO,
      source: sourceNotice,
      isAvailable: true,
      updatedAt: goldTimeISO,
    },
    gold_22k: {
      metalType: 'gold_22k',
      metalName: '22 Karat Standard Gold',
      purity: '91.6% Pure (916 Hallmark Standard)',
      price: gold22kPer10g,
      currency: 'INR',
      unit: '10g',
      changeAmount: gold22kChange,
      changePercentage: gold22kPct,
      previousClose: gold22kPrev10g,
      tradingDate: goldTimeISO,
      source: sourceNotice,
      isAvailable: true,
      updatedAt: goldTimeISO,
    },
    silver: {
      metalType: 'silver',
      metalName: 'Fine Silver 999',
      purity: '99.9% Pure Silver (1kg Bar Benchmark)',
      price: silverPerKg,
      currency: 'INR',
      unit: '1kg',
      changeAmount: silverChange,
      changePercentage: silverPct,
      previousClose: silverPrevKg,
      tradingDate: silverTimeISO,
      source: sourceNotice,
      isAvailable: true,
      updatedAt: silverTimeISO,
    },
  };

  return {
    rates,
    hasData: true,
    lastSuccessfulSync: new Date().toISOString(),
    nextScheduledSync: '07:00 AM IST',
    marketStatus: 'open',
    providerName: 'COMEX Live (Auto-Failover)',
    sourceNotice: fallbackNote ? `${sourceNotice} (${fallbackNote})` : sourceNotice,
    isStale: false,
  };
}

/**
 * Tier 3 Provider: api.gold-api.com (Unlimited Real-Time Spot) + open.er-api.com (Live INR)
 * Final automatic fallback if both GoldAPI.io and COMEX fail.
 */
export async function fetchGoldApiComOverview(): Promise<BullionOverview | null> {
  const [goldJson, silverJson, fxJson] = await Promise.all([
    fetchJsonWithTimeout<{ price?: number; updatedAt?: string }>(
      'https://api.gold-api.com/price/XAU',
      300
    ),
    fetchJsonWithTimeout<{ price?: number; updatedAt?: string }>(
      'https://api.gold-api.com/price/XAG',
      300
    ),
    fetchJsonWithTimeout<{ rates?: { INR?: number } }>(
      'https://open.er-api.com/v6/latest/USD',
      1800
    ),
  ]);

  const goldUsd = goldJson?.price;
  const silverUsd = silverJson?.price;
  const inrRate = fxJson?.rates?.INR;

  if (!goldUsd || !silverUsd || !inrRate || goldUsd <= 0 || silverUsd <= 0 || inrRate <= 0) {
    return null;
  }

  const goldTimeISO = goldJson.updatedAt || new Date().toISOString();
  const silverTimeISO = silverJson.updatedAt || goldTimeISO;

  const g24Raw = ((goldUsd * inrRate) / TROY_OUNCE_IN_GRAMS) * 10;
  const gold24kPer10g = Math.round(g24Raw);
  const gold22kPer10g = Math.round(g24Raw * (22 / 24));
  const silverPerKg = Math.round(((silverUsd * inrRate) / TROY_OUNCE_IN_GRAMS) * 1000);

  const sourceNotice =
    'International Spot Prices Converted to INR (Gold-API Spot Backup) — Not Official IBJA Domestic Retail Rates';

  const rates: Record<MetalType, BullionRate> = {
    gold_24k: {
      metalType: 'gold_24k',
      metalName: '24 Karat Fine Gold',
      purity: '99.9% Pure (International Spot in INR)',
      price: gold24kPer10g,
      currency: 'INR',
      unit: '10g',
      changeAmount: 0,
      changePercentage: 0,
      previousClose: null,
      tradingDate: goldTimeISO,
      source: sourceNotice,
      isAvailable: true,
      updatedAt: goldTimeISO,
    },
    gold_22k: {
      metalType: 'gold_22k',
      metalName: '22 Karat Standard Gold',
      purity: '91.6% Pure (916 Hallmark Standard)',
      price: gold22kPer10g,
      currency: 'INR',
      unit: '10g',
      changeAmount: 0,
      changePercentage: 0,
      previousClose: null,
      tradingDate: goldTimeISO,
      source: sourceNotice,
      isAvailable: true,
      updatedAt: goldTimeISO,
    },
    silver: {
      metalType: 'silver',
      metalName: 'Fine Silver 999',
      purity: '99.9% Pure Silver (1kg Bar Spot)',
      price: silverPerKg,
      currency: 'INR',
      unit: '1kg',
      changeAmount: 0,
      changePercentage: 0,
      previousClose: null,
      tradingDate: silverTimeISO,
      source: sourceNotice,
      isAvailable: true,
      updatedAt: silverTimeISO,
    },
  };

  return {
    rates,
    hasData: true,
    lastSuccessfulSync: new Date().toISOString(),
    nextScheduledSync: '07:00 AM IST',
    marketStatus: 'open',
    providerName: 'Gold-API Spot (Tier-3 Backup)',
    sourceNotice,
    isStale: false,
  };
}

/**
 * Fetches REAL historical daily/weekly COMEX candles converted to INR
 * for 7D, 1M, 3M, and 1Y trajectory charts.
 */
export async function fetchComexHistory(
  metal: MetalType,
  limit: number = 30
): Promise<HistoricalDataPoint[]> {
  const symbol = metal === 'silver' ? 'SI%3DF' : 'GC%3DF';
  const range =
    limit <= 7 ? '1mo' : limit <= 30 ? '1mo' : limit <= 90 ? '3mo' : '1y';
  const interval = limit > 90 ? '1wk' : '1d';

  const [metalJson, fxJson] = await Promise.all([
    fetchJsonWithTimeout<YahooChartResponse>(
      `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=${interval}&range=${range}`,
      1800
    ),
    fetchJsonWithTimeout<YahooChartResponse>(
      `https://query1.finance.yahoo.com/v8/finance/chart/INR%3DX?interval=${interval}&range=${range}`,
      1800
    ),
  ]);

  const mRes = metalJson?.chart?.result?.[0];
  const fRes = fxJson?.chart?.result?.[0];

  const mTimestamps = mRes?.timestamp || [];
  const mCloses = mRes?.indicators?.quote?.[0]?.close || [];
  const fTimestamps = fRes?.timestamp || [];
  const fCloses = fRes?.indicators?.quote?.[0]?.close || [];

  if (mTimestamps.length < 2 || mCloses.length < 2) {
    return [];
  }

  // Map YYYY-MM-DD -> USD/INR close rate
  const fxByDay = new Map<string, number>();
  let lastValidFx = fRes?.meta?.regularMarketPrice || 90;

  for (let i = 0; i < fTimestamps.length; i++) {
    const close = fCloses[i];
    if (close && close > 0) {
      const dayKey = new Date(fTimestamps[i] * 1000).toISOString().slice(0, 10);
      fxByDay.set(dayKey, close);
      lastValidFx = close;
    }
  }

  const points: HistoricalDataPoint[] = [];

  for (let i = 0; i < mTimestamps.length; i++) {
    const usdClose = mCloses[i];
    if (!usdClose || usdClose <= 0) continue;

    const dateObj = new Date(mTimestamps[i] * 1000);
    const dayKey = dateObj.toISOString().slice(0, 10);
    const fxRate = fxByDay.get(dayKey) ?? lastValidFx;
    lastValidFx = fxRate;

    const perGramInr = (usdClose * fxRate) / TROY_OUNCE_IN_GRAMS;
    let priceInr: number;
    if (metal === 'silver') {
      priceInr = Math.round(perGramInr * 1000);
    } else if (metal === 'gold_22k') {
      priceInr = Math.round(perGramInr * (22 / 24) * 10);
    } else {
      priceInr = Math.round(perGramInr * 10);
    }

    const formattedDate = dateObj.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      ...(limit > 90 ? { year: '2-digit' } : {}),
    });

    points.push({
      date: dateObj.toISOString(),
      formattedDate,
      price: priceInr,
    });
  }

  // Trim 7D view to the most recent 7 trading sessions
  if (limit <= 7 && points.length > 7) {
    return points.slice(-7);
  }

  return points;
}
