import { describe, it, expect } from 'vitest';
import {
  validateAlertInput,
  evaluatePriceAlert,
  evaluateAllAlerts,
  formatPriceTargetHitMessage,
} from '@/lib/alerts/evaluator';
import { PriceTargetAlert } from '@/lib/alerts/types';
import { BullionOverview } from '@/types/bullion';

function makeOverview(prices: { g24: number; g22: number; silver: number }): BullionOverview {
  const now = new Date().toISOString();
  return {
    hasData: true,
    lastSuccessfulSync: now,
    nextScheduledSync: '07:00 AM IST',
    marketStatus: 'open',
    providerName: 'COMEX Live (Auto-Failover)',
    sourceNotice: 'Test fixture',
    rates: {
      gold_24k: {
        metalType: 'gold_24k',
        metalName: '24K Fine Gold',
        purity: '99.9%',
        price: prices.g24,
        currency: 'INR',
        unit: '10g',
        changeAmount: 500,
        changePercentage: 0.45,
        previousClose: prices.g24 - 500,
        tradingDate: now,
        source: 'test',
        isAvailable: true,
        updatedAt: now,
      },
      gold_22k: {
        metalType: 'gold_22k',
        metalName: '22K Standard Gold',
        purity: '91.6%',
        price: prices.g22,
        currency: 'INR',
        unit: '10g',
        changeAmount: 450,
        changePercentage: 0.45,
        previousClose: prices.g22 - 450,
        tradingDate: now,
        source: 'test',
        isAvailable: true,
        updatedAt: now,
      },
      silver: {
        metalType: 'silver',
        metalName: 'Fine Silver 999',
        purity: '99.9%',
        price: prices.silver,
        currency: 'INR',
        unit: '1kg',
        changeAmount: -800,
        changePercentage: -0.6,
        previousClose: prices.silver + 800,
        tradingDate: now,
        source: 'test',
        isAvailable: true,
        updatedAt: now,
      },
    },
  };
}

describe('Custom Price-Target Alerts Engine', () => {
  it('validates and sanitizes legitimate alert payloads', () => {
    const res = validateAlertInput({
      metal: 'gold_24k',
      condition: 'below',
      targetPrice: 110500.4,
      label: 'Wedding *dip* target',
      source: 'web',
    });

    expect(res.valid).toBe(true);
    expect(res.sanitized?.targetPrice).toBe(110500);
    expect(res.sanitized?.label).toBe('Wedding dip target');
  });

  it('rejects invalid metals, negative prices, or unrealistic bounds', () => {
    expect(validateAlertInput({ metal: 'gold_24k', condition: 'below', targetPrice: -50 }).valid).toBe(false);
    expect(validateAlertInput({ metal: 'gold_24k', condition: 'below', targetPrice: 500 }).valid).toBe(false);
    expect(validateAlertInput({ metal: 'gold_24k', condition: 'below', targetPrice: 99_000_000 }).valid).toBe(false);
    expect(validateAlertInput({ metal: 'platinum' as never, condition: 'above', targetPrice: 100000 }).valid).toBe(false);
  });

  it('triggers "below" alerts on exact match or dip below target, and skips above target', () => {
    const alert: PriceTargetAlert = {
      id: 'a1b2c3',
      metal: 'gold_24k',
      condition: 'below',
      targetPrice: 110000,
      active: true,
      source: 'telegram',
      createdAt: new Date().toISOString(),
    };

    expect(evaluatePriceAlert(alert, 111000)).toBeNull();
    expect(evaluatePriceAlert(alert, 110000)?.currentPrice).toBe(110000);
    expect(evaluatePriceAlert(alert, 108500)?.deltaFromTarget).toBe(-1500);
  });

  it('triggers "above" alerts when live price equals or exceeds target', () => {
    const alert: PriceTargetAlert = {
      id: 'd4e5f6',
      metal: 'silver',
      condition: 'above',
      targetPrice: 140000,
      active: true,
      source: 'web',
      createdAt: new Date().toISOString(),
    };

    expect(evaluatePriceAlert(alert, 139999)).toBeNull();
    expect(evaluatePriceAlert(alert, 140000)?.currentPrice).toBe(140000);
    expect(evaluatePriceAlert(alert, 142500)?.deltaFromTarget).toBe(2500);
  });

  it('never re-triggers paused or already-triggered alerts', () => {
    const alreadyTriggered: PriceTargetAlert = {
      id: 'x1y2z3',
      metal: 'gold_22k',
      condition: 'below',
      targetPrice: 105000,
      active: true,
      triggeredAt: '2026-12-09T01:30:00Z',
      source: 'web',
      createdAt: '2026-12-08T01:30:00Z',
    };
    const paused: PriceTargetAlert = {
      ...alreadyTriggered,
      triggeredAt: undefined,
      active: false,
    };

    expect(evaluatePriceAlert(alreadyTriggered, 99000)).toBeNull();
    expect(evaluatePriceAlert(paused, 99000)).toBeNull();
  });

  it('evaluates a batch of mixed alerts against a live BullionOverview and formats hit messages', () => {
    const overview = makeOverview({ g24: 109500, g22: 100375, silver: 141200 });
    const alerts: PriceTargetAlert[] = [
      {
        id: 'hit001',
        metal: 'gold_24k',
        condition: 'below',
        targetPrice: 110000,
        label: 'Buy dip',
        active: true,
        source: 'telegram',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'miss02',
        metal: 'gold_22k',
        condition: 'above',
        targetPrice: 108000,
        active: true,
        source: 'web',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'hit003',
        metal: 'silver',
        condition: 'above',
        targetPrice: 140000,
        active: true,
        source: 'web',
        createdAt: new Date().toISOString(),
      },
    ];

    const matches = evaluateAllAlerts(alerts, overview);
    expect(matches).toHaveLength(2);
    expect(matches.map((m) => m.alert.id)).toEqual(['hit001', 'hit003']);

    const msg = formatPriceTargetHitMessage(matches[0]);
    expect(msg).toContain('24K Gold (10g)');
    expect(msg).toContain('₹1,09,500');
    expect(msg).toContain('Buy dip');
    expect(msg).toContain('hit001');
  });
});
