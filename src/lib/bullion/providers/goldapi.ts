import { BullionOverview, BullionRate, MetalType } from '@/types/bullion';
import { GoldApiQuote, GoldApiErrorResponse } from '../types';
import { localBullionStorage } from '../storage/local-storage';
import { fetchComexOverview, fetchGoldApiComOverview } from './comex-fallback';
import { fetchIbjaOverview } from './ibja';

const TROY_OUNCE_IN_GRAMS = 31.1034768;
const DEFAULT_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes cache to protect GoldAPI 150 reqs/month free plan
const MIN_FORCE_REFRESH_INTERVAL_MS = 60 * 1000; // 60 seconds minimum cooldown between manual refreshes
const QUOTA_CIRCUIT_BREAKER_MS = 6 * 60 * 60 * 1000; // Pause GoldAPI retries for 6h after quota exhaustion

interface CachedBullionData {
  overview: BullionOverview;
  timestamp: number;
}

export class GoldApiProvider {
  private inMemoryCache: CachedBullionData | null = null;
  private lastFetchTime: number = 0;
  private goldApiQuotaExhaustedUntil: number = 0;

  private getApiKey(): string | null {
    const key = process.env.GOLDAPI_API_KEY;
    if (!key || key.trim() === '' || key.includes('your-key-here')) {
      return null;
    }
    return key.trim();
  }

  /**
   * Fetches raw quote for a metal symbol (XAU or XAG) in INR from GoldAPI.io
   * Uses Next.js global edge caching (30 min) on normal reads to protect the 150/month quota across Vercel lambdas.
   */
  private async fetchMetalQuote(
    symbol: 'XAU' | 'XAG',
    apiKey: string,
    forceRefresh: boolean = false
  ): Promise<{
    success: boolean;
    data?: GoldApiQuote;
    error?: string;
    status?: number;
    isQuotaError?: boolean;
  }> {
    const url = `https://www.goldapi.io/api/${symbol}/INR`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'x-access-token': apiKey,
          'Content-Type': 'application/json',
          'User-Agent': 'Daily-Bullion-Alert/2.0',
        },
        ...(forceRefresh ? { cache: 'no-store' as const } : { next: { revalidate: 1800 } }),
      });

      if (!response.ok) {
        let errorMsg = `HTTP Error ${response.status}: ${response.statusText}`;
        try {
          const errJson = (await response.json()) as GoldApiErrorResponse;
          if (errJson.error || errJson.message) {
            errorMsg = errJson.error || errJson.message || errorMsg;
          }
        } catch {
          // Response body was not JSON
        }

        const lowerErr = errorMsg.toLowerCase();
        const isQuotaError =
          response.status === 429 ||
          response.status === 403 ||
          lowerErr.includes('quota') ||
          lowerErr.includes('limit') ||
          lowerErr.includes('exceeded');

        if (response.status === 401) {
          errorMsg = 'Invalid or unauthorized GOLDAPI_API_KEY.';
        } else if (isQuotaError) {
          errorMsg = 'GoldAPI.io monthly free quota reached (150 requests/month).';
        }

        return { success: false, error: errorMsg, status: response.status, isQuotaError };
      }

      const quote = (await response.json()) as GoldApiQuote;
      return { success: true, data: quote };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown network failure';
      return { success: false, error: `Failed to connect to GoldAPI.io: ${msg}` };
    }
  }

  /**
   * Normalizes raw GoldAPI XAU and XAG quotes into our standard BullionOverview
   */
  public normalizeQuotes(gold: GoldApiQuote, silver: GoldApiQuote): BullionOverview {
    const goldTimestampISO = new Date(gold.timestamp * 1000).toISOString();
    const silverTimestampISO = silver.timestamp
      ? new Date(silver.timestamp * 1000).toISOString()
      : goldTimestampISO;

    // 1. Gold 24K (per 10 grams)
    const gold24kPerGram =
      gold.price_gram_24k ?? (gold.price > 0 ? gold.price / TROY_OUNCE_IN_GRAMS : 0);
    const gold24kRaw10g = gold24kPerGram * 10;
    const gold24kPer10g = Math.round(gold24kRaw10g);

    const goldPrevClosePerGram = gold.prev_close_price / TROY_OUNCE_IN_GRAMS;
    const gold24kPrevRaw10g = goldPrevClosePerGram * 10;
    const gold24kPrevClose10g = Math.round(gold24kPrevRaw10g);
    const gold24kChangeAmount = gold24kPer10g - gold24kPrevClose10g;
    const gold24kChangePercentage =
      typeof gold.chp === 'number'
        ? Math.round(gold.chp * 100) / 100
        : gold24kPrevRaw10g > 0
        ? Math.round(((gold24kRaw10g - gold24kPrevRaw10g) / gold24kPrevRaw10g) * 10000) / 100
        : 0;

    // 2. Gold 22K (per 10 grams) — use dedicated price_gram_22k when provided
    const gold22kPerGram = gold.price_gram_22k ?? gold24kPerGram * (22 / 24);
    const gold22kRaw10g = gold22kPerGram * 10;
    const gold22kPer10g = Math.round(gold22kRaw10g);

    const gold22kPrevRaw10g = goldPrevClosePerGram * (22 / 24) * 10;
    const gold22kPrevClose10g = Math.round(gold22kPrevRaw10g);
    const gold22kChangeAmount = gold22kPer10g - gold22kPrevClose10g;
    const gold22kChangePercentage =
      typeof gold.chp === 'number'
        ? Math.round(gold.chp * 100) / 100
        : gold22kPrevRaw10g > 0
        ? Math.round(((gold22kRaw10g - gold22kPrevRaw10g) / gold22kPrevRaw10g) * 10000) / 100
        : 0;

    // 3. Silver 999 (per 1 kilogram = 1,000 grams)
    const silverPerGram =
      silver.price_gram_24k ?? (silver.price > 0 ? silver.price / TROY_OUNCE_IN_GRAMS : 0);
    const silverRawKg = silverPerGram * 1000;
    const silverPerKg = Math.round(silverRawKg);

    const silverPrevRawKg = (silver.prev_close_price / TROY_OUNCE_IN_GRAMS) * 1000;
    const silverPrevClosePerKg = Math.round(silverPrevRawKg);
    const silverChangeAmount = silverPerKg - silverPrevClosePerKg;
    const silverChangePercentage =
      typeof silver.chp === 'number'
        ? Math.round(silver.chp * 100) / 100
        : silverPrevRawKg > 0
        ? Math.round(((silverRawKg - silverPrevRawKg) / silverPrevRawKg) * 10000) / 100
        : 0;

    const sourceNotice =
      'International Spot Prices Converted to INR (FOREX) — Not Official IBJA Domestic Physical Rates';

    const rates: Record<MetalType, BullionRate> = {
      gold_24k: {
        metalType: 'gold_24k',
        metalName: '24 Karat Fine Gold',
        purity: '99.9% Pure (International Spot in INR)',
        price: gold24kPer10g,
        currency: 'INR',
        unit: '10g',
        changeAmount: gold24kChangeAmount,
        changePercentage: gold24kChangePercentage,
        previousClose: gold24kPrevClose10g,
        tradingDate: goldTimestampISO,
        source: sourceNotice,
        isAvailable: true,
        updatedAt: goldTimestampISO,
      },
      gold_22k: {
        metalType: 'gold_22k',
        metalName: '22 Karat Standard Gold',
        purity: '91.6% Pure (916 Hallmark Standard)',
        price: gold22kPer10g,
        currency: 'INR',
        unit: '10g',
        changeAmount: gold22kChangeAmount,
        changePercentage: gold22kChangePercentage,
        previousClose: gold22kPrevClose10g,
        tradingDate: goldTimestampISO,
        source: sourceNotice,
        isAvailable: true,
        updatedAt: goldTimestampISO,
      },
      silver: {
        metalType: 'silver',
        metalName: 'Fine Silver 999',
        purity: '99.9% Pure Silver (1kg Bar Spot)',
        price: silverPerKg,
        currency: 'INR',
        unit: '1kg',
        changeAmount: silverChangeAmount,
        changePercentage: silverChangePercentage,
        previousClose: silverPrevClosePerKg,
        tradingDate: silverTimestampISO,
        source: sourceNotice,
        isAvailable: true,
        updatedAt: silverTimestampISO,
      },
    };

    return {
      rates,
      hasData: true,
      lastSuccessfulSync: new Date().toISOString(),
      nextScheduledSync: '07:00 AM IST',
      marketStatus: 'open',
      providerName: 'GoldAPI.io (Live Spot)',
      sourceNotice,
      isStale: false,
    };
  }

  /**
   * 4-Tier Resilient Entrypoint:
   *   Tier 1: Official IBJA India Domestic Benchmark (ibjarates.com) + COMEX Live Intraday Parity
   *   Tier 2: Live COMEX (GC=F, SI=F + INR=X) — Unlimited Free Auto-Failover
   *   Tier 3: GoldAPI.io (when configured & quota available)
   *   Tier 4: api.gold-api.com + open.er-api.com — Unlimited Free Backup
   */
  public async getBullionPrices(forceRefresh: boolean = false): Promise<BullionOverview> {
    const now = Date.now();
    const apiKey = this.getApiKey();

    // 1. Cache evaluation
    const cacheAge = this.inMemoryCache ? now - this.inMemoryCache.timestamp : Infinity;
    const isCacheValid = cacheAge < DEFAULT_CACHE_TTL_MS;

    if (this.inMemoryCache && isCacheValid && !forceRefresh) {
      return {
        ...this.inMemoryCache.overview,
        cacheInfo: {
          isCached: true,
          cacheAgeSeconds: Math.floor(cacheAge / 1000),
          ttlSeconds: Math.floor((DEFAULT_CACHE_TTL_MS - cacheAge) / 1000),
        },
      };
    }

    if (forceRefresh && now - this.lastFetchTime < MIN_FORCE_REFRESH_INTERVAL_MS && this.inMemoryCache) {
      return {
        ...this.inMemoryCache.overview,
        staleReason: 'Refresh rate-limit: Please wait 60 seconds before forcing another live update.',
        cacheInfo: {
          isCached: true,
          cacheAgeSeconds: Math.floor(cacheAge / 1000),
          ttlSeconds: Math.floor((MIN_FORCE_REFRESH_INTERVAL_MS - (now - this.lastFetchTime)) / 1000),
        },
      };
    }

    this.lastFetchTime = now;
    let goldApiError: string | undefined;

    // 2. Fetch COMEX Live in parallel with IBJA so we get real India domestic rates + live global spot parity
    const [comexOverview, previousSnap] = await Promise.all([
      fetchComexOverview(),
      localBullionStorage.getLatestSnapshot().catch(() => null),
    ]);

    const ibjaOverview = await fetchIbjaOverview(comexOverview, previousSnap);
    if (ibjaOverview && ibjaOverview.hasData) {
      return this.cacheAndPersist(ibjaOverview, now);
    }

    // 3. TIER 2: Unlimited Free COMEX (GC=F, SI=F + INR=X)
    if (comexOverview && comexOverview.hasData) {
      const withBasis: BullionOverview = {
        ...comexOverview,
        pricingBasis: {
          basis: 'international_spot',
          gstPercent: 3,
          globalSpot: {
            gold_24k: comexOverview.rates.gold_24k.price,
            gold_22k: comexOverview.rates.gold_22k.price,
            silver: comexOverview.rates.silver.price,
          },
          indiaParityRatio: { gold_24k: 1, gold_22k: 1, silver: 1 },
        },
      };
      return this.cacheAndPersist(withBasis, now);
    }

    // 4. TIER 3: Try GoldAPI.io if key exists and circuit breaker is not tripped
    const isCircuitOpen = now < this.goldApiQuotaExhaustedUntil;
    if (apiKey && !isCircuitOpen) {
      const [goldRes, silverRes] = await Promise.all([
        this.fetchMetalQuote('XAU', apiKey, forceRefresh),
        this.fetchMetalQuote('XAG', apiKey, forceRefresh),
      ]);

      if (goldRes.success && goldRes.data && silverRes.success && silverRes.data) {
        const overview = this.normalizeQuotes(goldRes.data, silverRes.data);
        return this.cacheAndPersist(overview, now);
      }

      goldApiError = goldRes.error || silverRes.error || 'GoldAPI.io unavailable';
      if (goldRes.isQuotaError || silverRes.isQuotaError) {
        this.goldApiQuotaExhaustedUntil = now + QUOTA_CIRCUIT_BREAKER_MS;
        console.warn(
          '[Bullion Waterfall] GoldAPI.io quota exhausted — activating 6h circuit breaker.'
        );
      }
    } else if (!apiKey) {
      goldApiError = 'GOLDAPI_API_KEY not set';
    } else {
      goldApiError = 'GoldAPI.io quota paused (circuit breaker active)';
    }

    // 5. TIER 4: Unlimited Free api.gold-api.com + open.er-api.com
    const goldApiComOverview = await fetchGoldApiComOverview();
    if (goldApiComOverview && goldApiComOverview.hasData) {
      return this.cacheAndPersist(goldApiComOverview, now);
    }

    // 5. All live tiers failed — serve last verified snapshot with clear stale warning
    const fallbackOverview =
      this.inMemoryCache?.overview || (await localBullionStorage.getLatestSnapshot());

    if (fallbackOverview) {
      return {
        ...fallbackOverview,
        isStale: true,
        staleReason: `All live feeds temporarily unavailable (${goldApiError || 'network error'}). Serving last verified snapshot.`,
        error: goldApiError || 'Live refresh failed.',
      };
    }

    // 6. Clean empty error state — NEVER fabricate fake prices
    return {
      rates: {
        gold_24k: {
          metalType: 'gold_24k',
          metalName: '24 Karat Fine Gold',
          purity: '99.9% Pure',
          price: null,
          currency: 'INR',
          unit: '10g',
          changeAmount: null,
          changePercentage: null,
          previousClose: null,
          tradingDate: null,
          source: 'Unavailable',
          isAvailable: false,
        },
        gold_22k: {
          metalType: 'gold_22k',
          metalName: '22 Karat Standard Gold',
          purity: '91.6% Pure',
          price: null,
          currency: 'INR',
          unit: '10g',
          changeAmount: null,
          changePercentage: null,
          previousClose: null,
          tradingDate: null,
          source: 'Unavailable',
          isAvailable: false,
        },
        silver: {
          metalType: 'silver',
          metalName: 'Fine Silver 999',
          purity: '99.9% Pure',
          price: null,
          currency: 'INR',
          unit: '1kg',
          changeAmount: null,
          changePercentage: null,
          previousClose: null,
          tradingDate: null,
          source: 'Unavailable',
          isAvailable: false,
        },
      },
      hasData: false,
      lastSuccessfulSync: null,
      nextScheduledSync: '07:00 AM IST',
      marketStatus: 'awaiting_sync',
      providerName: 'All Feeds Offline',
      sourceNotice: 'Unable to connect to live bullion feeds. Please retry shortly.',
      error: goldApiError || 'All live bullion feeds failed.',
    };
  }

  private cacheAndPersist(overview: BullionOverview, now: number): BullionOverview {
    this.inMemoryCache = {
      overview,
      timestamp: now,
    };

    localBullionStorage.saveSnapshot(overview).catch((err) => {
      console.error('Failed to persist bullion snapshot:', err);
    });

    return {
      ...overview,
      cacheInfo: {
        isCached: false,
        cacheAgeSeconds: 0,
        ttlSeconds: Math.floor(DEFAULT_CACHE_TTL_MS / 1000),
      },
    };
  }
}

export const goldApiProvider = new GoldApiProvider();
