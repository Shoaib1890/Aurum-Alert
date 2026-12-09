import { BullionOverview, MetalType } from '@/types/bullion';
import { formatINR } from '@/lib/utils/formatters';
import { AlertCondition, AlertTriggerMatch, CreateAlertInput, PriceTargetAlert } from './types';

const VALID_METALS: MetalType[] = ['gold_24k', 'gold_22k', 'silver'];
const VALID_CONDITIONS: AlertCondition[] = ['below', 'above'];

export function getMetalDisplayInfo(metal: MetalType): {
  shortName: string;
  fullName: string;
  unitLabel: string;
} {
  if (metal === 'gold_24k') {
    return { shortName: '24K Gold', fullName: '24K Fine Gold', unitLabel: '10g' };
  }
  if (metal === 'gold_22k') {
    return { shortName: '22K Gold', fullName: '22K Standard Gold', unitLabel: '10g' };
  }
  return { shortName: 'Silver 999', fullName: 'Fine Silver 999', unitLabel: '1kg' };
}

/**
 * Validates incoming alert creation payloads before persisting.
 */
export function validateAlertInput(input: Partial<CreateAlertInput>): {
  valid: boolean;
  error?: string;
  sanitized?: CreateAlertInput;
} {
  if (!input.metal || !VALID_METALS.includes(input.metal)) {
    return { valid: false, error: 'Invalid metal. Choose 24K Gold, 22K Gold, or Silver 999.' };
  }

  if (!input.condition || !VALID_CONDITIONS.includes(input.condition)) {
    return { valid: false, error: 'Invalid condition. Choose "below" or "above".' };
  }

  const price = Number(input.targetPrice);
  if (!Number.isFinite(price) || price <= 0) {
    return { valid: false, error: 'Target price must be a positive INR amount.' };
  }

  const roundedPrice = Math.round(price);
  if (roundedPrice < 1000 || roundedPrice > 10_000_000) {
    return {
      valid: false,
      error: 'Target price must be between ₹1,000 and ₹1,00,00,000.',
    };
  }

  const cleanLabel = input.label
    ? input.label.replace(/[*_`[\]]/g, '').trim().slice(0, 60)
    : undefined;

  return {
    valid: true,
    sanitized: {
      metal: input.metal,
      condition: input.condition,
      targetPrice: roundedPrice,
      chatId: input.chatId?.trim() || undefined,
      label: cleanLabel || undefined,
      source: input.source ?? 'web',
    },
  };
}

/**
 * Evaluates whether a single active price-target alert has been crossed.
 * Inactive or already-triggered alerts never trigger twice unless re-armed.
 */
export function evaluatePriceAlert(
  alert: PriceTargetAlert,
  currentPrice: number | null
): AlertTriggerMatch | null {
  if (!alert.active || alert.triggeredAt) {
    return null;
  }

  if (currentPrice === null || !Number.isFinite(currentPrice) || currentPrice <= 0) {
    return null;
  }

  const isHit =
    alert.condition === 'below'
      ? currentPrice <= alert.targetPrice
      : currentPrice >= alert.targetPrice;

  if (!isHit) {
    return null;
  }

  return {
    alert,
    currentPrice,
    deltaFromTarget: Math.round(currentPrice - alert.targetPrice),
  };
}

/**
 * Evaluates all stored alerts against the latest BullionOverview snapshot.
 */
export function evaluateAllAlerts(
  alerts: PriceTargetAlert[],
  overview: BullionOverview
): AlertTriggerMatch[] {
  if (!overview.hasData) return [];

  const matches: AlertTriggerMatch[] = [];
  for (const alert of alerts) {
    const rate = overview.rates[alert.metal];
    const match = evaluatePriceAlert(alert, rate?.price ?? null);
    if (match) {
      matches.push(match);
    }
  }
  return matches;
}

/**
 * Formats a clean Telegram notification when a custom price target is crossed.
 */
export function formatPriceTargetHitMessage(match: AlertTriggerMatch): string {
  const { alert, currentPrice } = match;
  const meta = getMetalDisplayInfo(alert.metal);
  const directionText =
    alert.condition === 'below' ? 'dropped to / below' : 'rose to / above';
  const noteLine = alert.label ? `\nNote: _${alert.label}_` : '';

  return `*Price Target Hit — ${meta.shortName} (${meta.unitLabel})*

Live Spot: *${formatINR(currentPrice)}*
Target: ${alert.condition === 'below' ? '≤' : '≥'} ${formatINR(alert.targetPrice)}

${meta.shortName} has ${directionText} your set threshold.${noteLine}

_Alert ID \`${alert.id}\` has been paused so it won't repeat. Use /alert to set a new target._`;
}
