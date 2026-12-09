import { BullionOverview, MetalType } from '@/types/bullion';
import { BullionNewsItem } from '@/lib/news/types';
import { AlertCondition, PriceTargetAlert } from '@/lib/alerts/types';
import {
  getMetalDisplayInfo,
  validateAlertInput,
} from '@/lib/alerts/evaluator';
import { calculateIndiaRetailBill } from '@/lib/utils/calculations';
import {
  formatINR,
  formatChangeDelta,
  formatPercentage,
} from '@/lib/utils/formatters';

export type ParsedTelegramCommand =
  | { type: 'help' }
  | { type: 'gold' }
  | { type: 'silver' }
  | { type: 'rates' }
  | { type: 'news' }
  | {
      type: 'calc';
      rawArgs: string;
      grams: number;
      metal: MetalType;
      makingPercent?: number;
      unitLabel: string;
    }
  | { type: 'calc_invalid'; usage: string }
  | {
      type: 'alert_create';
      metal: MetalType;
      condition: AlertCondition;
      targetPrice: number;
      label?: string;
    }
  | { type: 'alert_invalid'; usage: string }
  | { type: 'alerts_list' }
  | { type: 'alert_delete'; alertId: string }
  | { type: 'unknown'; command: string };

const TOLA_TO_GRAMS = 11.6638;

function sanitizeTelegramMarkdown(text: string): string {
  return text.replace(/[*_`[\]]/g, '').replace(/\s+/g, ' ').trim();
}

function parseMetalToken(token: string): MetalType | null {
  const normalized = token.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (['24k', 'gold24k', '24kt', 'gold', 'xau', '999gold'].includes(normalized)) {
    return 'gold_24k';
  }
  if (['22k', 'gold22k', '22kt', '916', 'jewellery'].includes(normalized)) {
    return 'gold_22k';
  }
  if (['silver', 'xag', '999', 'silver999', 'chandi'].includes(normalized)) {
    return 'silver';
  }
  return null;
}

/**
 * Pure parser for Telegram slash commands.
 * Returns null for ordinary (non-command) chat messages so group chatter is ignored.
 */
export function parseTelegramCommand(text: string | undefined | null): ParsedTelegramCommand | null {
  if (!text) return null;
  const trimmed = text.trim();
  if (!trimmed.startsWith('/')) return null;

  const firstSpace = trimmed.search(/\s/);
  const rawCommand = firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace);
  const rawArgs = firstSpace === -1 ? '' : trimmed.slice(firstSpace).trim();

  // Strip @BotUsername suffix in Telegram groups (e.g. "/gold@AurumAlert_shoaib_bot" -> "/gold")
  const command = rawCommand.split('@')[0].toLowerCase();

  if (command === '/start' || command === '/help') {
    return { type: 'help' };
  }
  if (command === '/gold') {
    return { type: 'gold' };
  }
  if (command === '/silver') {
    return { type: 'silver' };
  }
  if (command === '/rates' || command === '/prices' || command === '/price') {
    return { type: 'rates' };
  }
  if (command === '/news') {
    return { type: 'news' };
  }
  if (command === '/alerts') {
    return { type: 'alerts_list' };
  }
  if (command === '/delalert' || command === '/removealert') {
    const alertId = rawArgs.split(/\s+/)[0]?.trim() || '';
    if (!alertId) {
      return {
        type: 'alert_invalid',
        usage: 'Usage: `/delalert <id>` (find IDs with `/alerts`)',
      };
    }
    return { type: 'alert_delete', alertId };
  }

  if (command === '/calc' || command === '/bill') {
    const usage =
      'Usage: `/calc <weight> <24k|22k|silver> [making%]`\nExamples:\n• `/calc 10g 22k`\n• `/calc 15g 22k 12%`\n• `/calc 1 tola 24k`\n• `/calc 1kg silver`';
    if (!rawArgs) {
      return { type: 'calc_invalid', usage };
    }

    const tokens = rawArgs.split(/\s+/);
    let idx = 0;

    // Parse quantity + optional attached unit (e.g. "10g", "1.5kg", "2tola", or "10" "grams")
    const qtyMatch = tokens[idx]?.match(/^(\d+(?:\.\d+)?)(g|gm|gms|gram|grams|kg|kilo|kilos|tola|tolas)?$/i);
    if (!qtyMatch) {
      return { type: 'calc_invalid', usage };
    }

    const qty = parseFloat(qtyMatch[1]);
    let unitRaw = qtyMatch[2]?.toLowerCase() || '';
    idx++;

    // Check if unit is a separate next token (e.g. "1 tola 24k")
    if (
      !unitRaw &&
      tokens[idx] &&
      /^(g|gm|gms|gram|grams|kg|kilo|kilos|tola|tolas)$/i.test(tokens[idx])
    ) {
      unitRaw = tokens[idx].toLowerCase();
      idx++;
    }

    if (!Number.isFinite(qty) || qty <= 0 || qty > 100000) {
      return { type: 'calc_invalid', usage };
    }

    // Parse metal token (defaults to 24K gold if omitted)
    let metal: MetalType = 'gold_24k';
    if (tokens[idx]) {
      const parsedMetal = parseMetalToken(tokens[idx]);
      if (parsedMetal) {
        metal = parsedMetal;
        idx++;
      } else if (!tokens[idx].endsWith('%') && !/^\d+(\.\d+)?$/.test(tokens[idx])) {
        return { type: 'calc_invalid', usage };
      }
    }

    // Optional making percentage (e.g. "12%" or "12")
    let makingPercent: number | undefined;
    if (tokens[idx]) {
      const makingMatch = tokens[idx].match(/^(\d+(?:\.\d+)?)%?$/);
      if (makingMatch) {
        const val = parseFloat(makingMatch[1]);
        if (val >= 0 && val <= 50) {
          makingPercent = val;
        }
      }
    }

    let grams = qty;
    let unitLabel = `${qty}g`;
    if (unitRaw.startsWith('kg') || unitRaw.startsWith('kilo')) {
      grams = qty * 1000;
      unitLabel = `${qty}kg`;
    } else if (unitRaw.startsWith('tola')) {
      grams = qty * TOLA_TO_GRAMS;
      unitLabel = `${qty} tola (${grams.toFixed(2)}g)`;
    } else if (!unitRaw && metal === 'silver' && qty <= 20) {
      // If user writes `/calc 1 silver` assume 1kg; otherwise grams
      grams = qty * 1000;
      unitLabel = `${qty}kg`;
    }

    // If user explicitly used /bill without specifying making%, default to 10% making
    if (command === '/bill' && makingPercent === undefined) {
      makingPercent = 10;
    }

    return {
      type: 'calc',
      rawArgs,
      grams,
      metal,
      makingPercent,
      unitLabel,
    };
  }

  if (command === '/alert') {
    const usage =
      'Usage: `/alert <24k|22k|silver> <below|above> <priceINR> [note]`\nExamples:\n• `/alert 24k below 110000`\n• `/alert 22k below 100000 wedding dip`\n• `/alert silver above 145000`';
    const tokens = rawArgs.split(/\s+/).filter(Boolean);
    if (tokens.length < 3) {
      return { type: 'alert_invalid', usage };
    }

    const metal = parseMetalToken(tokens[0]);
    const condRaw = tokens[1].toLowerCase();
    const condition: AlertCondition | null =
      condRaw === 'below' || condRaw === 'under' || condRaw === '<' || condRaw === '<='
        ? 'below'
        : condRaw === 'above' || condRaw === 'over' || condRaw === '>' || condRaw === '>='
        ? 'above'
        : null;

    const cleanPriceStr = tokens[2].replace(/[₹,]/g, '');
    const targetPrice = Number(cleanPriceStr);
    const label = tokens.slice(3).join(' ').trim() || undefined;

    if (!metal || !condition || !Number.isFinite(targetPrice) || targetPrice <= 0) {
      return { type: 'alert_invalid', usage };
    }

    return {
      type: 'alert_create',
      metal,
      condition,
      targetPrice: Math.round(targetPrice),
      label,
    };
  }

  return { type: 'unknown', command };
}

export interface CommandExecutorDeps {
  getOverview: () => Promise<BullionOverview>;
  getNews: () => Promise<BullionNewsItem[]>;
  listAlerts: (chatId: string) => Promise<PriceTargetAlert[]>;
  createAlert: (input: {
    metal: MetalType;
    condition: AlertCondition;
    targetPrice: number;
    chatId: string;
    label?: string;
    source: 'telegram';
  }) => Promise<PriceTargetAlert>;
  deleteAlert: (id: string) => Promise<boolean>;
}

/**
 * Executes a parsed Telegram slash command and returns the Markdown reply text.
 */
export async function executeTelegramCommand(
  parsed: ParsedTelegramCommand,
  chatId: string,
  deps: CommandExecutorDeps
): Promise<string> {
  switch (parsed.type) {
    case 'help':
      return `*Aurum Alert — Live Bot Commands*

• \`/gold\` — Live 24K & 22K Gold rates (10g)
• \`/silver\` — Live Fine Silver 999 rate (1kg)
• \`/rates\` — Quick Gold + Silver snapshot
• \`/news\` — Latest India bullion headlines
• \`/calc 10g 22k\` — Instant spot valuation
• \`/calc 10g 22k 12%\` — Retail bill (+Making & 3% GST)
• \`/alert 24k below 110000\` — Set price-target alert
• \`/alerts\` — View active price targets
• \`/delalert <id>\` — Remove an alert`;

    case 'calc_invalid':
    case 'alert_invalid':
      return parsed.usage;

    case 'unknown':
      return `Unknown command \`${sanitizeTelegramMarkdown(parsed.command)}\`. Type \`/help\` to see available commands.`;

    case 'gold': {
      const overview = await deps.getOverview();
      if (!overview.hasData || !overview.rates.gold_24k.price || !overview.rates.gold_22k.price) {
        return 'Live gold rates are temporarily unavailable. Please try again in a moment.';
      }
      const g24 = overview.rates.gold_24k;
      const g22 = overview.rates.gold_22k;
      const g24Move = `${formatChangeDelta(g24.changeAmount)} / ${formatPercentage(g24.changePercentage)}`;
      const g22Move = `${formatChangeDelta(g22.changeAmount)} / ${formatPercentage(g22.changePercentage)}`;
      const perGram24 = Math.round((g24.price ?? 0) / 10);
      const perGram22 = Math.round((g22.price ?? 0) / 10);

      return `*Live Gold Rates (10g)*

• *24K Fine:* ${formatINR(g24.price)} (${g24Move})
  _${formatINR(perGram24)}/g · Prev Close: ${formatINR(g24.previousClose)}_
• *22K Hallmark:* ${formatINR(g22.price)} (${g22Move})
  _${formatINR(perGram22)}/g · Prev Close: ${formatINR(g22.previousClose)}_`;
    }

    case 'silver': {
      const overview = await deps.getOverview();
      const s = overview.rates.silver;
      if (!overview.hasData || !s.price) {
        return 'Live silver rates are temporarily unavailable. Please try again in a moment.';
      }
      const move = `${formatChangeDelta(s.changeAmount)} / ${formatPercentage(s.changePercentage)}`;
      const perGram = Math.round(s.price / 1000);

      return `*Live Silver Rate (1kg)*

• *Silver 999:* ${formatINR(s.price)} (${move})
  _${formatINR(perGram)}/g · Prev Close: ${formatINR(s.previousClose)}_`;
    }

    case 'rates': {
      const overview = await deps.getOverview();
      if (!overview.hasData) {
        return 'Live bullion rates are temporarily unavailable. Please try again shortly.';
      }
      const g24 = overview.rates.gold_24k;
      const g22 = overview.rates.gold_22k;
      const s = overview.rates.silver;
      const ratio =
        g24.price && s.price
          ? ((g24.price / 10) / (s.price / 1000)).toFixed(2)
          : '—';

      return `*Live Bullion Snapshot*

*Gold (10g)*
• 24K: ${formatINR(g24.price)} (${formatPercentage(g24.changePercentage)})
• 22K: ${formatINR(g22.price)} (${formatPercentage(g22.changePercentage)})

*Silver (1kg)*
• 999: ${formatINR(s.price)} (${formatPercentage(s.changePercentage)})

Au/Ag Ratio: ${ratio}x`;
    }

    case 'news': {
      const items = await deps.getNews();
      if (items.length === 0) {
        return 'No fresh bullion headlines available right now. Please try again shortly.';
      }
      const top: BullionNewsItem[] = [];
      const seenSources = new Set<string>();
      for (const item of items) {
        const key = item.source.toLowerCase();
        if (seenSources.has(key)) continue;
        seenSources.add(key);
        top.push(item);
        if (top.length >= 4) break;
      }

      const lines = top.map(
        (item) =>
          `• ${sanitizeTelegramMarkdown(item.title)} — _${sanitizeTelegramMarkdown(item.source)}_`
      );
      return `*Latest Bullion News*\n\n${lines.join('\n')}`;
    }

    case 'calc': {
      const overview = await deps.getOverview();
      const rate = overview.rates[parsed.metal];
      if (!overview.hasData || !rate.price) {
        return 'Live prices are unavailable right now. Please try again in a moment.';
      }

      const spotPerGram = parsed.metal === 'silver' ? rate.price / 1000 : rate.price / 10;
      const meta = getMetalDisplayInfo(parsed.metal);

      if (parsed.makingPercent === undefined) {
        const rawTotal = Math.round(parsed.grams * spotPerGram);
        return `*Spot Valuation — ${parsed.unitLabel} ${meta.shortName}*

• Spot Rate: ${formatINR(Math.round(spotPerGram))}/g
• Wholesale Value: *${formatINR(rawTotal)}*

_Tip: Add making % for an India showroom bill with 3% GST, e.g._ \`/calc ${parsed.unitLabel} ${parsed.metal === 'gold_22k' ? '22k' : parsed.metal === 'silver' ? 'silver' : '24k'} 12%\``;
      }

      const bill = calculateIndiaRetailBill({
        metal: parsed.metal,
        grams: parsed.grams,
        spotPerGram,
        makingPercent: parsed.makingPercent,
        includeCustoms: false,
        gstPercent: 3,
      });

      return `*India Retail Bill — ${parsed.unitLabel} ${meta.shortName}*

• Base Metal (${formatINR(Math.round(spotPerGram))}/g): ${formatINR(bill.baseSpotValue)}
• Making Charges (${bill.makingPercent}%): +${formatINR(bill.makingCharges)}
• Indian GST (3%): +${formatINR(bill.gstAmount)}
• *Est. Total Payable: ${formatINR(bill.totalPayable)}*`;
    }

    case 'alert_create': {
      const validation = validateAlertInput({
        metal: parsed.metal,
        condition: parsed.condition,
        targetPrice: parsed.targetPrice,
        chatId,
        label: parsed.label,
        source: 'telegram',
      });
      if (!validation.valid || !validation.sanitized) {
        return `Could not create alert: ${validation.error}`;
      }

      const created = await deps.createAlert({
        metal: validation.sanitized.metal,
        condition: validation.sanitized.condition,
        targetPrice: validation.sanitized.targetPrice,
        chatId,
        label: validation.sanitized.label,
        source: 'telegram',
      });

      const meta = getMetalDisplayInfo(created.metal);
      const noteText = created.label ? `\nNote: _${created.label}_` : '';
      return `*Price Target Set* (ID: \`${created.id}\`)

• Metal: ${meta.shortName} (${meta.unitLabel})
• Trigger: ${created.condition === 'below' ? 'Drops ≤' : 'Rises ≥'} *${formatINR(created.targetPrice)}*${noteText}

I'll ping this chat automatically when live spot crosses your target. Use \`/delalert ${created.id}\` to cancel.`;
    }

    case 'alerts_list': {
      const [alerts, overview] = await Promise.all([
        deps.listAlerts(chatId),
        deps.getOverview().catch(() => null),
      ]);

      const active = alerts.filter((a) => a.active && !a.triggeredAt);
      if (active.length === 0) {
        return `No active price targets set.\n\nCreate one anytime with:\n\`/alert 24k below 110000\``;
      }

      const lines = active.map((a) => {
        const meta = getMetalDisplayInfo(a.metal);
        const livePrice = overview?.rates[a.metal]?.price ?? null;
        const gapStr =
          livePrice !== null
            ? ` (Live: ${formatINR(livePrice)})`
            : '';
        const note = a.label ? ` — _${a.label}_` : '';
        return `• \`${a.id}\` | ${meta.shortName} ${a.condition === 'below' ? '≤' : '≥'} *${formatINR(a.targetPrice)}*${gapStr}${note}`;
      });

      return `*Active Price Targets (${active.length})*\n\n${lines.join('\n')}\n\nRemove with \`/delalert <id>\``;
    }

    case 'alert_delete': {
      const deleted = await deps.deleteAlert(parsed.alertId);
      if (!deleted) {
        return `No alert found with ID \`${sanitizeTelegramMarkdown(parsed.alertId)}\`. Use \`/alerts\` to check active IDs.`;
      }
      return `Removed price target \`${sanitizeTelegramMarkdown(parsed.alertId)}\`.`;
    }
  }
}
