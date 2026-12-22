import { describe, it, expect } from 'vitest';
import {
  calculateDayChange,
  calculateIndiaRetailBill,
} from '@/lib/utils/calculations';
import { GoldApiProvider } from '@/lib/bullion/providers/goldapi';
import { parseIbjaHtml } from '@/lib/bullion/providers/ibja';
import { GoldApiQuote } from '@/lib/bullion/types';

describe('Bullion Financial Math & Normalization', () => {
  it('calculates positive and negative day change amounts and percentages accurately', () => {
    const up = calculateDayChange(113392, 111523);
    expect(up.changeAmount).toBe(1869);
    expect(up.changePercentage).toBe(1.68);
    expect(up.isPositive).toBe(true);
    expect(up.isNeutral).toBe(false);

    const down = calculateDayChange(98944, 100000);
    expect(down.changeAmount).toBe(-1056);
    expect(down.changePercentage).toBe(-1.06);
    expect(down.isPositive).toBe(false);
  });

  it('handles null or zero previousClose safely without NaN or Infinity', () => {
    const resNull = calculateDayChange(110000, null);
    expect(resNull.changeAmount).toBeNull();
    expect(resNull.changePercentage).toBeNull();
    expect(resNull.isNeutral).toBe(true);

    const resZero = calculateDayChange(110000, 0);
    expect(resZero.changeAmount).toBeNull();
    expect(resZero.changePercentage).toBeNull();
  });

  it('computes India retail jewellery bill with making charges and 3% GST', () => {
    const bill = calculateIndiaRetailBill({
      metal: 'gold_22k',
      grams: 10,
      spotPerGram: 10000,
      makingPercent: 12,
      includeCustoms: false,
      gstPercent: 3,
    });

    // Base: 100,000 | Making (12%): 12,000 | Subtotal: 112,000 | GST (3%): 3,360 | Total: 115,360
    expect(bill.baseSpotValue).toBe(100000);
    expect(bill.customsPremium).toBe(0);
    expect(bill.makingCharges).toBe(12000);
    expect(bill.gstAmount).toBe(3360);
    expect(bill.totalPayable).toBe(115360);
  });

  it('applies optional 6% India customs/landing premium before making charges and GST', () => {
    const bill = calculateIndiaRetailBill({
      metal: 'gold_24k',
      grams: 10,
      spotPerGram: 10000,
      makingPercent: 10,
      includeCustoms: true,
      customsPercent: 6,
      gstPercent: 3,
    });

    // Base: 100,000 | Customs (6%): 6,000 | Metal Subtotal: 106,000
    // Making (10%): 10,600 | Pre-tax: 116,600 | GST (3%): 3,498 | Total: 120,098
    expect(bill.customsPremium).toBe(6000);
    expect(bill.metalSubtotal).toBe(106000);
    expect(bill.makingCharges).toBe(10600);
    expect(bill.gstAmount).toBe(3498);
    expect(bill.totalPayable).toBe(120098);
  });

  it('normalizes GoldAPI XAU/INR and XAG/INR quotes using dedicated price_gram_22k and independent silver timestamp', () => {
    const provider = new GoldApiProvider();
    const goldQuote: GoldApiQuote = {
      timestamp: 1765000000,
      metal: 'XAU',
      currency: 'INR',
      exchange: 'FOREXCOM',
      symbol: 'FOREXCOM:XAUINR',
      prev_close_price: 346875, // ~11,152.3/g -> 111,523 per 10g
      open_price: 347000,
      low_price: 346000,
      high_price: 353000,
      open_time: 1764960000,
      price: 352689,
      ch: 5814,
      chp: 1.68,
      price_gram_24k: 11339.2,
      price_gram_22k: 10394.3,
    };

    const silverQuote: GoldApiQuote = {
      timestamp: 1765000600, // 10 min newer than gold
      metal: 'XAG',
      currency: 'INR',
      exchange: 'FOREXCOM',
      symbol: 'FOREXCOM:XAGINR',
      prev_close_price: 4263.1,
      open_price: 4270,
      low_price: 4250,
      high_price: 4320,
      open_time: 1764960000,
      price: 4301.8,
      ch: 38.7,
      chp: 0.91,
      price_gram_24k: 138.306,
    };

    const overview = provider.normalizeQuotes(goldQuote, silverQuote);

    expect(overview.hasData).toBe(true);
    expect(overview.rates.gold_24k.price).toBe(113392);
    expect(overview.rates.gold_22k.price).toBe(103943); // Uses dedicated API 22K field
    expect(overview.rates.silver.price).toBe(138306); // 138.306 * 1000g
    expect(overview.rates.gold_24k.changePercentage).toBe(1.68);
    expect(overview.rates.silver.changePercentage).toBe(0.91);
    expect(overview.rates.silver.updatedAt).not.toBe(overview.rates.gold_24k.updatedAt);
  });

  it('falls back to 22/24 purity formula when API omits price_gram_22k', () => {
    const provider = new GoldApiProvider();
    const goldQuote: GoldApiQuote = {
      timestamp: 1765000000,
      metal: 'XAU',
      currency: 'INR',
      exchange: 'FOREXCOM',
      symbol: 'FOREXCOM:XAUINR',
      prev_close_price: 311034.768, // exact 10,000/g -> 100,000 per 10g
      open_price: 311034.768,
      low_price: 311034.768,
      high_price: 311034.768,
      open_time: 1764960000,
      price: 311034.768,
      ch: 0,
      chp: 0,
      // omit price_gram_24k and price_gram_22k
    };

    const silverQuote: GoldApiQuote = {
      ...goldQuote,
      metal: 'XAG',
      price: 3110.34768, // exact 100/g -> 100,000 per 1kg
      prev_close_price: 3110.34768,
    };

    const overview = provider.normalizeQuotes(goldQuote, silverQuote);
    expect(overview.rates.gold_24k.price).toBe(100000);
    expect(overview.rates.gold_22k.price).toBe(Math.round(100000 * (22 / 24)));
    expect(overview.rates.silver.price).toBe(100000);
  });

  it('parses official IBJA AM and PM session HTML and prioritizes PM rates once published', () => {
    const amOnlyHtml = `
      <span id="lblGold999_AM">123539</span>
      <span id="lblGold916_AM">113162</span>
      <span id="lblSilver999_AM">145200</span>
      <span id="lblGold999_PM"></span>
    `;
    const am = parseIbjaHtml(amOnlyHtml);
    expect(am).toEqual({
      gold24k: 123539,
      gold22k: 113162,
      silver: 145200,
      session: 'AM',
    });

    const pmHtml = `
      <span id="lblGold999_AM">123539</span>
      <span id="lblGold916_AM">113162</span>
      <span id="lblSilver999_AM">145200</span>
      <span id="lblGold999_PM">124100</span>
      <span id="lblGold916_PM">113675</span>
      <span id="lblSilver999_PM">146050</span>
    `;
    const pm = parseIbjaHtml(pmHtml);
    expect(pm).toEqual({
      gold24k: 124100,
      gold22k: 113675,
      silver: 146050,
      session: 'PM',
    });

    // Rejects broken/out-of-bounds values cleanly
    expect(parseIbjaHtml('<span id="lblGold999_AM">99</span>')).toBeNull();
  });
});
