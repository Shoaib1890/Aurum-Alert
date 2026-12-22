import { BullionOverview, BullionRate, MetalType } from '@/types/bullion';

const IBJA_URL = 'https://ibjarates.com/';
const FETCH_TIMEOUT_MS = 6000;

export interface ParsedIbjaRates {
  gold24k: number; // Fine Gold 999 per 10g (INR, ex-GST)
  gold22k: number; // Standard Gold 916 per 10g (INR, ex-GST)
  silver: number; // Fine Silver 999 per 1kg (INR, ex-GST)
  session: 'AM' | 'PM';
}

function extractNumericSpan(html: string, id: string): number | null {
  const re = new RegExp(`id="${id}"[^>]*>\\s*([\\d,]+(?:\\.\\d+)?)\\s*<`, 'i');
  const match = html.match(re);
  if (!match) return null;
  const parsed = parseFloat(match[1].replace(/,/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
}

/**
 * Pure parser for official IBJA (India Bullion & Jewellers Association) published rates.
 * Prefers PM closing session rates once published (~5:30 PM IST), otherwise AM opening rates.
 */
export function parseIbjaHtml(html: string): ParsedIbjaRates | null {
  const g24Pm = extractNumericSpan(html, 'lblGold999_PM');
  const g22Pm = extractNumericSpan(html, 'lblGold916_PM');
  const agPm = extractNumericSpan(html, 'lblSilver999_PM');

  const g24Am = extractNumericSpan(html, 'lblGold999_AM');
  const g22Am = extractNumericSpan(html, 'lblGold916_AM');
  const agAm = extractNumericSpan(html, 'lblSilver999_AM');

  const hasPm = Boolean(g24Pm && g22Pm && agPm);
  const gold24k = hasPm ? g24Pm : g24Am;
  const gold22k = hasPm ? g22Pm : g22Am;
  const silver = hasPm ? agPm : agAm;

  if (!gold24k || !gold22k || !silver) {
    return null;
  }

  // Sanity guard so broken HTML never produces absurd rates
  if (
    gold24k < 40000 ||
    gold24k > 500000 ||
    gold22k < 35000 ||
    gold22k > 460000 ||
    silver < 35000 ||
    silver > 500000
  ) {
    return null;
  }

  return {
    gold24k,
    gold22k,
    silver,
    session: hasPm ? 'PM' : 'AM',
  };
}

/**
 * Fetches official India domestic benchmark rates from IBJA (ibjarates.com — 100% free, RBI-referenced).
 * Pairs with optional COMEX live overview to retain accurate intraday % deltas, global spot comparison,
 * and live India landed parity ratios for historical charts.
 */
export async function fetchIbjaOverview(
  comexOverview?: BullionOverview | null,
  previousSnapshot?: BullionOverview | null
): Promise<BullionOverview | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(IBJA_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AurumAlert/2.0; +https://aurumalert.vercel.app)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
      next: { revalidate: 900 }, // 15-minute edge cache
    });

    if (!res.ok) return null;
    const html = await res.text();
    const parsed = parseIbjaHtml(html);
    if (!parsed) return null;

    const nowIso = new Date().toISOString();

    const computeChange = (
      metal: MetalType,
      currentPrice: number
    ): {
      previousClose: number | null;
      changeAmount: number | null;
      changePercentage: number | null;
    } => {
      // 1. Prefer live COMEX session % delta applied to IBJA base (reflects today's real market move)
      const comexPct = comexOverview?.rates[metal]?.changePercentage;
      if (typeof comexPct === 'number' && Number.isFinite(comexPct) && comexPct !== 0) {
        const prev = Math.round(currentPrice / (1 + comexPct / 100));
        return {
          previousClose: prev,
          changeAmount: currentPrice - prev,
          changePercentage: Math.round(comexPct * 100) / 100,
        };
      }

      // 2. Otherwise compare against previous stored IBJA snapshot if price moved
      const prevIbja = previousSnapshot?.rates[metal]?.price;
      if (
        previousSnapshot?.pricingBasis?.basis === 'ibja_india' &&
        prevIbja &&
        prevIbja > 0 &&
        prevIbja !== currentPrice
      ) {
        const diff = currentPrice - prevIbja;
        return {
          previousClose: prevIbja,
          changeAmount: diff,
          changePercentage: Math.round((diff / prevIbja) * 10000) / 100,
        };
      }

      return {
        previousClose: currentPrice,
        changeAmount: 0,
        changePercentage: 0,
      };
    };

    const g24Delta = computeChange('gold_24k', parsed.gold24k);
    const g22Delta = computeChange('gold_22k', parsed.gold22k);
    const agDelta = computeChange('silver', parsed.silver);

    const comexG24 = comexOverview?.rates.gold_24k.price ?? null;
    const comexG22 = comexOverview?.rates.gold_22k.price ?? null;
    const comexAg = comexOverview?.rates.silver.price ?? null;

    const safeRatio = (ibjaVal: number, comexVal: number | null, fallbackRatio: number) => {
      if (!comexVal || comexVal <= 0) return fallbackRatio;
      const ratio = ibjaVal / comexVal;
      return ratio > 0.9 && ratio < 1.5 ? Math.round(ratio * 10000) / 10000 : fallbackRatio;
    };

    const sourceNotice = `Official IBJA India Domestic Benchmark (${parsed.session} Session, Ex-GST) — Referenced by RBI & Indian Banks`;

    const rates: Record<MetalType, BullionRate> = {
      gold_24k: {
        metalType: 'gold_24k',
        metalName: '24 Karat Fine Gold',
        purity: `999 Purity · IBJA India (${parsed.session})`,
        price: parsed.gold24k,
        currency: 'INR',
        unit: '10g',
        changeAmount: g24Delta.changeAmount,
        changePercentage: g24Delta.changePercentage,
        previousClose: g24Delta.previousClose,
        tradingDate: nowIso,
        source: sourceNotice,
        isAvailable: true,
        updatedAt: nowIso,
      },
      gold_22k: {
        metalType: 'gold_22k',
        metalName: '22 Karat Standard Gold',
        purity: `916 Hallmark · IBJA India (${parsed.session})`,
        price: parsed.gold22k,
        currency: 'INR',
        unit: '10g',
        changeAmount: g22Delta.changeAmount,
        changePercentage: g22Delta.changePercentage,
        previousClose: g22Delta.previousClose,
        tradingDate: nowIso,
        source: sourceNotice,
        isAvailable: true,
        updatedAt: nowIso,
      },
      silver: {
        metalType: 'silver',
        metalName: 'Fine Silver 999',
        purity: `999 Silver · IBJA India (${parsed.session})`,
        price: parsed.silver,
        currency: 'INR',
        unit: '1kg',
        changeAmount: agDelta.changeAmount,
        changePercentage: agDelta.changePercentage,
        previousClose: agDelta.previousClose,
        tradingDate: nowIso,
        source: sourceNotice,
        isAvailable: true,
        updatedAt: nowIso,
      },
    };

    return {
      rates,
      hasData: true,
      lastSuccessfulSync: nowIso,
      nextScheduledSync: '07:00 AM IST',
      marketStatus: 'open',
      providerName: `IBJA India (${parsed.session}) + COMEX Live`,
      sourceNotice,
      pricingBasis: {
        basis: 'ibja_india',
        session: parsed.session,
        gstPercent: 3,
        globalSpot: {
          gold_24k: comexG24,
          gold_22k: comexG22,
          silver: comexAg,
        },
        indiaParityRatio: {
          gold_24k: safeRatio(parsed.gold24k, comexG24, 1.147),
          gold_22k: safeRatio(parsed.gold22k, comexG22, 1.147),
          silver: safeRatio(parsed.silver, comexAg, 1.176),
        },
      },
      isStale: false,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
