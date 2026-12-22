import { BullionOverview, MetalType } from '@/types/bullion';
import { BullionNewsItem } from '@/lib/news/types';
import { calculateIndiaRetailBill } from '@/lib/utils/calculations';
import {
  formatChangeDelta,
  formatINR,
  formatPercentage,
} from '@/lib/utils/formatters';
import {
  AssistantAction,
  AssistantChatTurn,
  AssistantProvider,
  AssistantResponsePayload,
  AssistantTargetView,
} from './types';

const LLM_TIMEOUT_MS = 9000;
const TOLA_TO_GRAMS = 11.6638;
const PROVIDER_COOLDOWN_MS = 30 * 60 * 1000; // Pause a provider for 30m after HTTP 429 quota hit

const providerCooldownUntil = new Map<AssistantProvider, number>();

export function resetAiProviderCircuitBreakers(): void {
  providerCooldownUntil.clear();
}

function isProviderInCooldown(provider: AssistantProvider): boolean {
  const until = providerCooldownUntil.get(provider);
  return typeof until === 'number' && Date.now() < until;
}

function tripProviderCooldown(provider: AssistantProvider): void {
  providerCooldownUntil.set(provider, Date.now() + PROVIDER_COOLDOWN_MS);
}

const VALID_VIEWS = new Set<AssistantTargetView>([
  'desk',
  'portfolio',
  'news',
  'vault',
  'calculator',
  'telegram',
]);

const VALID_METALS = new Set<MetalType>(['gold_24k', 'gold_22k', 'silver']);

const VIEW_LABELS: Record<AssistantTargetView, string> = {
  desk: 'Market Desk',
  portfolio: 'My Vault (P&L)',
  news: 'Market News',
  vault: '3D Assay Vault',
  calculator: 'Valuation Studio',
  telegram: 'Alerts & Notifications',
};

export function getConfiguredAiProviders(): AssistantProvider[] {
  const active: AssistantProvider[] = [];

  const ollamaUrl = process.env.OLLAMA_BASE_URL?.trim();
  if (ollamaUrl && !ollamaUrl.includes('your-')) active.push('ollama');

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey && !groqKey.includes('your-')) active.push('groq');

  const nvidiaKey = process.env.NVIDIA_API_KEY?.trim();
  if (nvidiaKey && !nvidiaKey.includes('your-')) active.push('nvidia');

  const openrouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (openrouterKey && !openrouterKey.includes('your-')) active.push('openrouter');

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey && !geminiKey.includes('your-')) active.push('gemini');

  active.push('built_in');
  return active;
}

export function getConfiguredAiProvider(): AssistantProvider {
  return getConfiguredAiProviders()[0] ?? 'built_in';
}

function detectMetal(query: string): MetalType | undefined {
  const lower = query.toLowerCase();
  if (/\b(silver|xag|chandi|999 silver)\b/.test(lower)) return 'silver';
  if (/\b(22k|22kt|22 carat|22 karat|916|jewellery|jewelry)\b/.test(lower)) {
    return 'gold_22k';
  }
  if (/\b(24k|24kt|24 carat|24 karat|gold|xau|bullion)\b/.test(lower)) {
    return 'gold_24k';
  }
  return undefined;
}

/**
 * Deterministic intent detection for instant page forwarding & metal switching.
 */
export function detectNavigationAction(query: string): AssistantAction | undefined {
  const lower = query.toLowerCase();
  const metal = detectMetal(lower);

  if (/\b(news|headline|headlines|stories|digest|breaking|update|updates|article)\b/.test(lower)) {
    return { type: 'navigate', view: 'news', label: 'Opened Market News' };
  }
  if (/\b(3d|ingot|bar|assay|specimen|rotate|inspect)\b/.test(lower)) {
    return {
      type: 'navigate',
      view: 'vault',
      metal: metal ?? 'gold_24k',
      label: 'Opened 3D Assay Vault',
    };
  }
  if (/\b(my vault|vault|holding|holdings|portfolio|p&l|pnl|profit|loss|my gold)\b/.test(lower)) {
    return { type: 'navigate', view: 'portfolio', label: 'Opened My Vault (P&L)' };
  }
  if (/\b(calc|calculate|calculator|bill|gst|making|jewellery|jewelry|estimate|estimator|valuation|tola|grams?)\b/.test(lower)) {
    return {
      type: 'navigate',
      view: 'calculator',
      metal,
      label: 'Opened Valuation Studio',
    };
  }
  if (/\b(alert|alerts|notify|notification|notifications|push|telegram|bot|subscribe|7 ?am|cron|target)\b/.test(lower)) {
    return {
      type: 'navigate',
      view: 'telegram',
      label: 'Opened Alerts & Notifications',
    };
  }
  if (/\b(chart|graph|history|historical|7d|1m|3m|1y|desk|home|overview|dashboard|rate|rates|price|prices|spot)\b/.test(lower)) {
    return {
      type: 'navigate',
      view: 'desk',
      metal,
      label: metal ? `Switched Desk to ${metal === 'silver' ? 'Silver 999' : metal === 'gold_22k' ? '22K Gold' : '24K Gold'}` : 'Opened Market Desk',
    };
  }

  return undefined;
}

function tryParseInlineCalculation(
  query: string,
  overview: BullionOverview
): { reply: string; action: AssistantAction } | null {
  const qtyMatch = query.match(
    /(\d+(?:\.\d+)?)\s*(g|gm|gms|gram|grams|kg|kilo|kilos|tola|tolas)\b/i
  );
  if (!qtyMatch) return null;

  const qty = parseFloat(qtyMatch[1]);
  if (!qty || qty <= 0 || qty > 100000) return null;

  const unitRaw = qtyMatch[2].toLowerCase();
  const grams = unitRaw.startsWith('kg') || unitRaw.startsWith('kilo')
    ? qty * 1000
    : unitRaw.startsWith('tola')
    ? qty * TOLA_TO_GRAMS
    : qty;

  const metal: MetalType = detectMetal(query) ?? 'gold_22k';
  const rate = overview.rates[metal];
  if (!rate.price) return null;

  const perGram = metal === 'silver' ? rate.price / 1000 : rate.price / 10;
  const makingMatch = query.match(/(\d+(?:\.\d+)?)\s*%/);
  const makingPct = makingMatch ? Math.min(Math.max(parseFloat(makingMatch[1]), 0), 35) : null;
  const wantsRetailBill =
    makingPct !== null || /\b(gst|bill|making|retail|showroom|jewellery|jewelry)\b/i.test(query);

  const metalLabel =
    metal === 'gold_24k' ? '24K Gold' : metal === 'gold_22k' ? '22K Gold' : 'Silver 999';

  if (wantsRetailBill) {
    const appliedMaking = makingPct ?? (metal === 'silver' ? 8 : 12);
    // IBJA already includes Indian customs & import landing duties — never double-count customs!
    const isIbja = overview.pricingBasis?.basis === 'ibja_india';
    const bill = calculateIndiaRetailBill({
      metal,
      grams,
      spotPerGram: perGram,
      makingPercent: appliedMaking,
      includeCustoms: !isIbja,
    });
    return {
      reply: `Estimated India retail bill for **${qty} ${unitRaw} of ${metalLabel}** (${appliedMaking}% making + 3% GST): **${formatINR(bill.totalPayable)}**\n• ${isIbja ? 'IBJA Metal Value' : 'Base Spot'}: ${formatINR(bill.baseSpotValue)}\n• Making (${appliedMaking}%): ${formatINR(bill.makingCharges)}\n• GST (3%): ${formatINR(bill.gstAmount)}`,
      action: {
        type: 'navigate',
        view: 'calculator',
        metal,
        label: 'Opened Valuation Studio',
      },
    };
  }

  const spotValue = Math.round(grams * perGram);
  return {
    reply: `Live spot valuation for **${qty} ${unitRaw} of ${metalLabel}** is **${formatINR(spotValue)}** (at ₹${Math.round(perGram).toLocaleString('en-IN')}/g, ex-GST & making). Say "${qty}${unitRaw} ${metal === 'silver' ? 'silver' : metal === 'gold_22k' ? '22k' : '24k'} with 12% making" for a full retail GST bill!`,
    action: {
      type: 'navigate',
      view: 'calculator',
      metal,
      label: 'Opened Valuation Studio',
    },
  };
}

/**
 * 100% deterministic, zero-cost, zero-hallucination local assistant engine.
 * Always succeeds even when no external LLM key or Ollama server is configured.
 */
export function runBuiltInGroundedAssistant(
  query: string,
  overview: BullionOverview,
  news: BullionNewsItem[]
): AssistantResponsePayload {
  const lower = query.toLowerCase().trim();
  const g24 = overview.rates.gold_24k;
  const g22 = overview.rates.gold_22k;
  const ag = overview.rates.silver;

  // 1. Direct weight / bill calculation
  const calcHit = tryParseInlineCalculation(query, overview);
  if (calcHit) {
    return {
      reply: calcHit.reply,
      provider: 'built_in',
      action: calcHit.action,
      suggestions: ['24K Gold rate today', 'Latest bullion news', 'Open My Vault'],
    };
  }

  // 2. Greeting / capabilities
  if (/^(hi|hello|hey|namaste|help|what can you do|who are you)[!?. ]*$/i.test(lower)) {
    return {
      reply: `Hey! I'm **Volta AI**, your built-in assistant. Ask me for live **24K/22K Gold & Silver rates**, **India GST jewellery bills** (e.g. "10g 22k with 12% making"), **latest market news**, or tell me to jump straight to any section like **My Vault**, **3D Bar**, or **Notifications**.`,
      provider: 'built_in',
      suggestions: [
        "What's today's gold & silver rate?",
        'Calculate 10g 22K with 12% making',
        'Show latest market news',
        'Open 3D Assay Vault',
      ],
    };
  }

  // 3. News queries
  if (/\b(news|headline|headlines|stories|breaking|digest|happening|market update)\b/.test(lower)) {
    const top = news.slice(0, 2);
    const newsLines =
      top.length > 0
        ? top.map((n, i) => `${i + 1}. ${n.title} (${n.source})`).join('\n')
        : 'Live headlines are syncing — opening the Market Newsroom for you now.';
    return {
      reply: `Here are the latest bullion headlines:\n${newsLines}\n\nTaking you straight to **Market News**!`,
      provider: 'built_in',
      action: { type: 'navigate', view: 'news', label: 'Opened Market News' },
      suggestions: ["What's today's gold rate?", 'Enable 7 AM notifications', 'Open 3D Vault'],
    };
  }

  // 4. GST / Purity / Formula Q&A
  if (/\b(22k vs 24k|difference|purity|hallmark|troy|gst|customs|ratio)\b/.test(lower)) {
    if (/\bratio\b/.test(lower) && g24.price && ag.price) {
      const ratio = (g24.price / 10 / (ag.price / 1000)).toFixed(2);
      return {
        reply: `The live **Gold-to-Silver (Au/Ag) ratio** is **${ratio}x** — meaning 1 gram of 24K Gold currently costs ${ratio} grams of Fine Silver 999.`,
        provider: 'built_in',
        action: { type: 'navigate', view: 'desk', label: 'Opened Market Desk' },
        suggestions: ['Show silver rate', 'Calculate 1kg silver', 'Latest market news'],
      };
    }
    if (/\bgst\b/.test(lower)) {
      return {
        reply: `In India, jewellery purchases attract **3% GST** applied on **(Metal Value + Making Charges)**. Making charges typically range from 4% (coins) to 18% (bridal). I've opened the **Valuation Studio** so you can test exact bills!`,
        provider: 'built_in',
        action: { type: 'navigate', view: 'calculator', metal: 'gold_22k', label: 'Opened Valuation Studio' },
        suggestions: ['10g 22K with 12% making', '24K vs 22K difference', '24K Gold rate'],
      };
    }
    return {
      reply: `**24K Gold (999.9)** is 99.9% pure investment bullion (${g24.price ? formatINR(g24.price) : '—'}/10g), while **22K Gold (916 Hallmark)** is 91.67% pure alloyed for durable jewellery (${g22.price ? formatINR(g22.price) : '—'}/10g). Standard bullion pricing uses **1 Troy Ounce = 31.1035g**.`,
      provider: 'built_in',
      suggestions: ['Calculate 10g 22K bill', 'Open 3D Assay Vault', 'Show latest news'],
    };
  }

  // 5. Explicit section forwarding (Vault, 3D, Notifications/Alerts, Calculator)
  const navAction = detectNavigationAction(query);
  if (navAction && navAction.view !== 'desk') {
    const viewDesc: Record<AssistantTargetView, string> = {
      desk: 'live spot benchmarks and historical INR charts',
      portfolio: 'your private holdings & live profit/loss tracker',
      news: 'live India & global bullion headlines',
      vault: 'interactive 360° 3D bullion ingot inspection',
      calculator: 'the wholesale & India 3% GST retail bill estimator',
      telegram: '7:00 AM IST Web Push, Telegram broadcasts, and custom price-target alerts',
    };
    return {
      reply: `Taking you straight to **${VIEW_LABELS[navAction.view]}** for ${viewDesc[navAction.view]}.`,
      provider: 'built_in',
      action: navAction,
      suggestions: ["What's today's gold rate?", '10g 22K with 12% making', 'Show latest news'],
    };
  }

  // 6. Live Price & Market Desk answers
  if (/\b(price|rate|rates|gold|silver|24k|22k|today|spot|chart|market|live|cost|how much)\b/.test(lower)) {
    const metal = detectMetal(lower);
    if (metal === 'silver' && ag.price) {
      return {
        reply: `**Silver 999 (1 kg):** **${formatINR(ag.price)}** (${formatChangeDelta(ag.changeAmount)} / ${formatPercentage(ag.changePercentage)} today) — ₹${Math.round(ag.price / 1000).toLocaleString('en-IN')}/g.`,
        provider: 'built_in',
        action: { type: 'navigate', view: 'desk', metal: 'silver', label: 'Switched Desk to Silver 999' },
        suggestions: ['24K Gold rate', 'Calculate 1kg silver', 'Open 3D silver bar'],
      };
    }
    if (metal === 'gold_22k' && g22.price) {
      return {
        reply: `**22K Gold (10g · 916):** **${formatINR(g22.price)}** (${formatChangeDelta(g22.changeAmount)} / ${formatPercentage(g22.changePercentage)} today) — ₹${Math.round(g22.price / 10).toLocaleString('en-IN')}/g.`,
        provider: 'built_in',
        action: { type: 'navigate', view: 'desk', metal: 'gold_22k', label: 'Switched Desk to 22K Gold' },
        suggestions: ['Calculate 10g 22K + 12% making', '24K Gold rate', 'Show latest news'],
      };
    }
    if (overview.hasData && g24.price && g22.price && ag.price) {
      return {
        reply: `Live India bullion spot benchmarks:\n• **24K Gold (10g):** ${formatINR(g24.price)} (${formatPercentage(g24.changePercentage)})\n• **22K Gold (10g):** ${formatINR(g22.price)} (${formatPercentage(g22.changePercentage)})\n• **Silver 999 (1kg):** ${formatINR(ag.price)} (${formatPercentage(ag.changePercentage)})`,
        provider: 'built_in',
        action: { type: 'navigate', view: 'desk', metal: metal ?? 'gold_24k', label: 'Opened Market Desk' },
        suggestions: ['10g 22K with 12% making', 'Show latest news', 'Enable 7 AM alerts'],
      };
    }
  }

  // 7. Helpful general fallback
  return {
    reply: `I can give you live **24K/22K Gold & Silver rates**, calculate **India retail GST bills**, summarize **market news**, or take you directly to **My Vault**, **3D Assay Vault**, **Valuation Studio**, or **Notifications**. Try tapping one of the suggestions below!`,
    provider: 'built_in',
    suggestions: [
      "What's today's 24K gold rate?",
      'Calculate 10g 22K with 12% making',
      'Show latest market news',
      'Enable push notifications',
    ],
  };
}

function buildLiveSystemPrompt(
  overview: BullionOverview,
  news: BullionNewsItem[]
): string {
  const g24 = overview.rates.gold_24k;
  const g22 = overview.rates.gold_22k;
  const ag = overview.rates.silver;

  const isIbja = overview.pricingBasis?.basis === 'ibja_india';
  const liveRatesBlock = overview.hasData
    ? `LIVE INDIA BULLION BENCHMARKS (${isIbja ? 'Official IBJA Domestic' : 'International Spot'}):
- 24K Gold (10g): ${g24.price ? `${formatINR(g24.price)} ex-GST / ${formatINR(Math.round(g24.price * 1.03))} incl. 3% GST` : 'N/A'} (${formatPercentage(g24.changePercentage)})
- 22K Gold (10g): ${g22.price ? `${formatINR(g22.price)} ex-GST / ${formatINR(Math.round(g22.price * 1.03))} incl. 3% GST` : 'N/A'} (${formatPercentage(g22.changePercentage)})
- Silver 999 (1kg): ${ag.price ? `${formatINR(ag.price)} ex-GST / ${formatINR(Math.round(ag.price * 1.03))} incl. 3% GST` : 'N/A'} (${formatPercentage(ag.changePercentage)})`
    : 'LIVE RATES: Temporarily syncing.';

  const newsBlock =
    news.length > 0
      ? `TOP LIVE HEADLINES:\n${news
          .slice(0, 3)
          .map((n, i) => `${i + 1}. ${n.title} (${n.source})`)
          .join('\n')}`
      : 'TOP LIVE HEADLINES: None currently cached.';

  return `You are Volta AI, the concise, helpful built-in AI assistant inside Aurum Alert / Volta News.
Answer using ONLY accurate facts and the live data below (never invent prices or headlines). Keep replies short (2-4 lines max).

${liveRatesBlock}

${newsBlock}

AVAILABLE APP SECTIONS you can forward the user to:
- "desk": Market Desk (live spot prices & 7D-1Y charts)
- "portfolio": My Vault (personal holdings & live P&L tracker)
- "news": Market News (live bullion RSS newsroom & push opt-in)
- "vault": 3D Assay Vault (interactive 3D gold/silver bar)
- "calculator": Valuation Studio (wholesale + India 3% GST retail jewellery bill calculator)
- "telegram": Alerts & Notifications (7 AM IST Web Push, Telegram bot & price-target alerts)

You MUST respond with valid JSON ONLY matching this schema:
{
  "reply": "Short helpful response in plain text or light **bold** markdown",
  "navigateTo": null | "desk" | "portfolio" | "news" | "vault" | "calculator" | "telegram",
  "metal": null | "gold_24k" | "gold_22k" | "silver",
  "suggestions": ["short follow-up 1", "short follow-up 2", "short follow-up 3"]
}`;
}

function parseLlmJsonResponse(
  rawText: string,
  provider: AssistantProvider,
  fallbackAction?: AssistantAction
): AssistantResponsePayload | null {
  try {
    const match = rawText.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]) as {
      reply?: unknown;
      navigateTo?: unknown;
      metal?: unknown;
      suggestions?: unknown;
    };

    if (typeof parsed.reply !== 'string' || !parsed.reply.trim()) {
      return null;
    }

    const hasExplicitNavField = 'navigateTo' in parsed;
    let action: AssistantAction | undefined = hasExplicitNavField
      ? undefined
      : fallbackAction;
    if (
      typeof parsed.navigateTo === 'string' &&
      VALID_VIEWS.has(parsed.navigateTo as AssistantTargetView)
    ) {
      const view = parsed.navigateTo as AssistantTargetView;
      const metal =
        typeof parsed.metal === 'string' && VALID_METALS.has(parsed.metal as MetalType)
          ? (parsed.metal as MetalType)
          : undefined;
      action = {
        type: 'navigate',
        view,
        ...(metal ? { metal } : {}),
        label: `Opened ${VIEW_LABELS[view]}`,
      };
    }

    const suggestions = Array.isArray(parsed.suggestions)
      ? parsed.suggestions
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.trim().slice(0, 48))
          .slice(0, 3)
      : ["Today's gold rate", 'Show latest news', 'Open Valuation Studio'];

    return {
      reply: parsed.reply.trim().slice(0, 800),
      provider,
      ...(action ? { action } : {}),
      suggestions,
    };
  } catch {
    return null;
  }
}

async function tryOllama(
  query: string,
  history: AssistantChatTurn[],
  systemPrompt: string,
  fallbackAction?: AssistantAction
): Promise<AssistantResponsePayload | null> {
  const baseUrl = process.env.OLLAMA_BASE_URL?.trim();
  if (!baseUrl || baseUrl.includes('your-')) return null;

  const model = process.env.OLLAMA_MODEL?.trim() || 'llama3.2:3b';
  const apiKey = process.env.OLLAMA_API_KEY?.trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        stream: false,
        format: 'json',
        messages: [
          { role: 'system', content: systemPrompt },
          ...history.slice(-6),
          { role: 'user', content: query },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const json = (await res.json()) as { message?: { content?: string } };
    const text = json.message?.content;
    return text ? parseLlmJsonResponse(text, 'ollama', fallbackAction) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const DEFAULT_GROQ_MODELS = [
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-120b',
];

const DEFAULT_NVIDIA_MODELS = [
  'nvidia/nemotron-3.5-lightning-30b-a3b',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
  'nvidia/nemotron-3-ultra-550b-a55b',
];

const DEFAULT_OPENROUTER_MODELS = [
  'nvidia/nemotron-3.5-lightning:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'openrouter/free',
];

async function tryOpenAiCompatibleProvider(options: {
  provider: 'groq' | 'nvidia' | 'openrouter';
  endpoint: string;
  apiKey: string;
  models: string[];
  extraHeaders?: Record<string, string>;
  query: string;
  history: AssistantChatTurn[];
  systemPrompt: string;
  fallbackAction?: AssistantAction;
}): Promise<AssistantResponsePayload | null> {
  if (isProviderInCooldown(options.provider)) return null;

  for (const model of options.models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

    try {
      const payload: Record<string, unknown> = {
        model,
        temperature: 0.2,
        max_tokens: 600,
        messages: [
          { role: 'system', content: options.systemPrompt },
          ...options.history.slice(-6),
          { role: 'user', content: options.query },
        ],
      };

      if (options.provider === 'groq') {
        delete payload.max_tokens;
        payload.max_completion_tokens = 600;
        payload.response_format = { type: 'json_object' };
        if (model.startsWith('openai/gpt-oss')) {
          payload.reasoning_effort = 'low';
        }
      } else if (options.provider === 'nvidia') {
        // Disable hidden chain-of-thought reasoning on Nemotron so JSON lands fast in message.content
        payload.chat_template_kwargs = { enable_thinking: false };
      }

      const res = await fetch(options.endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          'Content-Type': 'application/json',
          ...(options.extraHeaders ?? {}),
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (res.status === 429 || res.status === 402) {
        tripProviderCooldown(options.provider);
        console.warn(
          `[Volta AI] ${options.provider} returned HTTP ${res.status} — activating 30m circuit breaker and failing over.`
        );
        return null;
      }

      if (res.status === 404 || res.status === 400) {
        continue;
      }

      if (!res.ok) return null;

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = json.choices?.[0]?.message?.content;
      const parsed = text
        ? parseLlmJsonResponse(text, options.provider, options.fallbackAction)
        : null;
      if (parsed) return parsed;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

async function tryGroq(
  query: string,
  history: AssistantChatTurn[],
  systemPrompt: string,
  fallbackAction?: AssistantAction
): Promise<AssistantResponsePayload | null> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || apiKey.includes('your-')) return null;

  const configured = process.env.GROQ_MODEL?.trim();
  const models = configured
    ? [configured, ...DEFAULT_GROQ_MODELS.filter((m) => m !== configured)]
    : DEFAULT_GROQ_MODELS;

  return tryOpenAiCompatibleProvider({
    provider: 'groq',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    apiKey,
    models,
    query,
    history,
    systemPrompt,
    fallbackAction,
  });
}

async function tryNvidiaNim(
  query: string,
  history: AssistantChatTurn[],
  systemPrompt: string,
  fallbackAction?: AssistantAction
): Promise<AssistantResponsePayload | null> {
  const apiKey = process.env.NVIDIA_API_KEY?.trim();
  if (!apiKey || apiKey.includes('your-')) return null;

  const configured = process.env.NVIDIA_MODEL?.trim();
  const models = configured
    ? [configured, ...DEFAULT_NVIDIA_MODELS.filter((m) => m !== configured)]
    : DEFAULT_NVIDIA_MODELS;

  return tryOpenAiCompatibleProvider({
    provider: 'nvidia',
    endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions',
    apiKey,
    models,
    query,
    history,
    systemPrompt,
    fallbackAction,
  });
}

async function tryOpenRouter(
  query: string,
  history: AssistantChatTurn[],
  systemPrompt: string,
  fallbackAction?: AssistantAction
): Promise<AssistantResponsePayload | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey || apiKey.includes('your-')) return null;

  const configured = process.env.OPENROUTER_MODEL?.trim();
  const models = configured
    ? [configured, ...DEFAULT_OPENROUTER_MODELS.filter((m) => m !== configured)]
    : DEFAULT_OPENROUTER_MODELS;

  return tryOpenAiCompatibleProvider({
    provider: 'openrouter',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    apiKey,
    models,
    extraHeaders: {
      'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL?.trim() || 'https://aurumalert.vercel.app',
      'X-Title': 'Aurum Alert / Volta AI',
    },
    query,
    history,
    systemPrompt,
    fallbackAction,
  });
}

async function tryGemini(
  query: string,
  history: AssistantChatTurn[],
  systemPrompt: string,
  fallbackAction?: AssistantAction
): Promise<AssistantResponsePayload | null> {
  if (isProviderInCooldown('gemini')) return null;
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey.includes('your-')) return null;

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  try {
    const historyBlock = history
      .slice(-4)
      .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}: ${t.content}`)
      .join('\n');

    const prompt = [
      systemPrompt,
      historyBlock ? `RECENT CONVERSATION:\n${historyBlock}` : '',
      `USER QUERY: ${query}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 320 },
        }),
        signal: controller.signal,
      }
    );

    if (res.status === 429) {
      tripProviderCooldown('gemini');
      return null;
    }
    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? parseLlmJsonResponse(text, 'gemini', fallbackAction) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Main AI Assistant orchestrator:
 * 1. For exact math bills (e.g. "10g 22k 12%"), returns exact deterministic calculation immediately.
 * 2. Tries configured free AI provider: Ollama -> Groq Free Tier -> Gemini Free Tier.
 * 3. Falls back seamlessly to built-in grounded assistant (zero latency, ₹0 cost, never fails).
 */
export async function processAssistantQuery(options: {
  query: string;
  history?: AssistantChatTurn[];
  overview: BullionOverview;
  news: BullionNewsItem[];
}): Promise<AssistantResponsePayload> {
  const cleanQuery = options.query.trim().slice(0, 400);
  const history = options.history ?? [];

  // Exact financial math always stays deterministic so LLMs never miscalculate GST/making charges
  const exactCalc = tryParseInlineCalculation(cleanQuery, options.overview);
  if (exactCalc) {
    return {
      reply: exactCalc.reply,
      provider: 'built_in',
      action: exactCalc.action,
      suggestions: ['24K Gold rate today', 'Show latest news', 'Open My Vault'],
    };
  }

  const fallbackAction = detectNavigationAction(cleanQuery);
  const systemPrompt = buildLiveSystemPrompt(options.overview, options.news);

  // Pluggable ₹0 provider waterfall with automatic 429 circuit-breaker failover:
  // Ollama -> Groq -> NVIDIA NIM (Nemotron) -> OpenRouter (:free) -> Gemini -> Built-In
  const ollamaHit = await tryOllama(cleanQuery, history, systemPrompt, fallbackAction);
  if (ollamaHit) return ollamaHit;

  const groqHit = await tryGroq(cleanQuery, history, systemPrompt, fallbackAction);
  if (groqHit) return groqHit;

  const nvidiaHit = await tryNvidiaNim(cleanQuery, history, systemPrompt, fallbackAction);
  if (nvidiaHit) return nvidiaHit;

  const openRouterHit = await tryOpenRouter(cleanQuery, history, systemPrompt, fallbackAction);
  if (openRouterHit) return openRouterHit;

  const geminiHit = await tryGemini(cleanQuery, history, systemPrompt, fallbackAction);
  if (geminiHit) return geminiHit;

  return runBuiltInGroundedAssistant(cleanQuery, options.overview, options.news);
}
