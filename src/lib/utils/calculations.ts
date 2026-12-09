import { MetalType } from '@/types/bullion';

/**
 * Calculates day change amount and percentage between current price and previous trading close
 */
export function calculateDayChange(
  currentPrice: number | null,
  previousClose: number | null
): {
  changeAmount: number | null;
  changePercentage: number | null;
  isPositive: boolean;
  isNeutral: boolean;
} {
  if (
    currentPrice === null ||
    previousClose === null ||
    previousClose === 0
  ) {
    return {
      changeAmount: null,
      changePercentage: null,
      isPositive: false,
      isNeutral: true,
    };
  }

  const changeAmount = currentPrice - previousClose;
  const changePercentage = (changeAmount / previousClose) * 100;

  return {
    changeAmount: Math.round(changeAmount * 100) / 100,
    changePercentage: Math.round(changePercentage * 100) / 100,
    isPositive: changeAmount > 0,
    isNeutral: changeAmount === 0,
  };
}

export interface RetailBillBreakdown {
  metal: MetalType;
  grams: number;
  spotPerGram: number;
  baseSpotValue: number;
  customsPremium: number;
  metalSubtotal: number;
  makingPercent: number;
  makingCharges: number;
  gstAmount: number;
  totalPayable: number;
}

/**
 * Computes an India showroom retail jewellery/bullion bill breakdown:
 *   Base Spot + Optional India Customs/Landing (~6%) + Making Charges (%) + 3% Indian GST.
 */
export function calculateIndiaRetailBill(params: {
  metal: MetalType;
  grams: number;
  spotPerGram: number;
  makingPercent?: number;
  includeCustoms?: boolean;
  customsPercent?: number;
  gstPercent?: number;
}): RetailBillBreakdown {
  const grams = Math.max(0, params.grams);
  const spotPerGram = Math.max(0, params.spotPerGram);
  const makingPercent = Math.min(50, Math.max(0, params.makingPercent ?? 0));
  const customsPercent = params.includeCustoms ? (params.customsPercent ?? 6) : 0;
  const gstPercent = params.gstPercent ?? 3;

  const baseSpotValue = grams * spotPerGram;
  const customsPremium = baseSpotValue * (customsPercent / 100);
  const metalSubtotal = baseSpotValue + customsPremium;
  const makingCharges = metalSubtotal * (makingPercent / 100);
  const preTaxSubtotal = metalSubtotal + makingCharges;
  const gstAmount = preTaxSubtotal * (gstPercent / 100);
  const totalPayable = preTaxSubtotal + gstAmount;

  return {
    metal: params.metal,
    grams,
    spotPerGram,
    baseSpotValue: Math.round(baseSpotValue),
    customsPremium: Math.round(customsPremium),
    metalSubtotal: Math.round(metalSubtotal),
    makingPercent,
    makingCharges: Math.round(makingCharges),
    gstAmount: Math.round(gstAmount),
    totalPayable: Math.round(totalPayable),
  };
}
