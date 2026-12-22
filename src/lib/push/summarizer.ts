import { BullionNewsItem } from '@/lib/news/types';
import { ArticleSummary, PushNotificationPayload } from './types';
import { PushRepository, pushRepository } from './repository';

const SUMMARY_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const AI_TIMEOUT_MS = 6000;
const MAX_BULLET_LENGTH = 84;
const MAX_TITLE_LENGTH = 72;
const MAX_PUSH_BODY_BYTES = 2600; // Safely below 4096-byte Web Push encrypted payload limit

const memoryCache = new Map<string, ArticleSummary>();

function normalizeText(text: string): string {
  return text
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateClean(text: string, maxLen: number): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > maxLen * 0.55 ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[,;:\-–—]+$/, '').trim()}…`;
}

function ensurePeriod(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  if (/[.!?…]$/.test(trimmed)) return trimmed;
  return `${trimmed}.`;
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

function tokenOverlapRatio(a: string, b: string): number {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let overlap = 0;
  for (const token of setA) {
    if (setB.has(token)) overlap++;
  }
  return overlap / Math.min(setA.size, setB.size);
}

/**
 * Deterministic, zero-hallucination extractive summarizer.
 * Uses ONLY text present in the article's title, description, and content.
 * Produces 2–3 concise, factual bullet points without inventing external claims.
 */
export function generateExtractiveBullets(article: BullionNewsItem): string[] {
  const title = normalizeText(article.title);
  const source = normalizeText(article.source || 'Market Wire');
  const rawDesc = normalizeText(article.description || '');
  const rawContent = normalizeText(article.content || '');

  // Strip repeated source name or exact title echo from description/content
  const stripPublisherNoise = (text: string): string => {
    let cleaned = text;
    if (source) {
      const escapedSource = source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      cleaned = cleaned.replace(new RegExp(`\\s*(?:[-–—|]\\s*)?${escapedSource}$`, 'i'), '');
      cleaned = cleaned.replace(new RegExp(`^${escapedSource}\\s*[:\\-–—]\\s*`, 'i'), '');
    }
    return cleaned.trim();
  };

  const combinedBody = [rawContent, rawDesc]
    .map(stripPublisherNoise)
    .filter((t) => Boolean(t) && tokenOverlapRatio(t, title) < 0.88)
    .join('. ');

  // Extract candidate factual sentences from description + content (avoid splitting on Mr./Dr./Rs.)
  const sentenceCandidates = combinedBody
    .split(/(?<!\b(?:Mr|Mrs|Ms|Dr|Rs|St|vs|No))\.(?:\s+)|(?<=[!?])\s+|\s*[;•|]\s*|\s+—\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 18 && s.length <= 260)
    .filter((s) => s.toLowerCase() !== source.toLowerCase())
    .filter((s) => !/^(read more|click here|subscribe|watch|live updates|also read)/i.test(s))
    .filter((s) => tokenOverlapRatio(s, title) < 0.88);

  // Score sentences by factual density (numbers, %, ₹/$, named entities, concise length)
  const scored = sentenceCandidates.map((sentence, idx) => {
    let score = 0;
    if (idx === 0) score += 15; // Lead sentence carries strongest factual context
    if (/\d/.test(sentence)) score += 18;
    if (/(₹|\$|%|crore|lakh|troy|gram|kg|rbi|fed|mcx|sebi|gst|duty|rate|record|high|low)/i.test(sentence)) {
      score += 20;
    }
    if (sentence.length >= 35 && sentence.length <= 130) score += 10;
    return { sentence, score, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);

  const bullets: string[] = [];
  for (const candidate of scored) {
    const isDuplicate = bullets.some((b) => tokenOverlapRatio(b, candidate.sentence) >= 0.65);
    if (isDuplicate) continue;
    bullets.push(ensurePeriod(truncateClean(candidate.sentence, MAX_BULLET_LENGTH)));
    if (bullets.length >= 3) break;
  }

  // If RSS description echoed only the title (common on Google News RSS), split title clauses factually
  if (bullets.length < 2) {
    const titleClauses = title
      .split(/\s*[:;|–—]\s*|\s+as\s+|\s+amid\s+|\s+after\s+|\s+while\s+/i)
      .map((part) => part.trim())
      .filter((part) => part.length >= 16);

    for (const clause of titleClauses) {
      const formatted = ensurePeriod(
        truncateClean(clause.charAt(0).toUpperCase() + clause.slice(1), MAX_BULLET_LENGTH)
      );
      if (bullets.some((b) => tokenOverlapRatio(b, formatted) >= 0.72)) continue;
      bullets.push(formatted);
      if (bullets.length >= 2) break;
    }
  }

  // Guarantee at least 2 grounded bullets using strictly observed metadata (never invented facts)
  if (bullets.length === 0) {
    bullets.push(ensurePeriod(truncateClean(title, MAX_BULLET_LENGTH)));
  }

  if (bullets.length < 2) {
    const categoryLabel =
      article.category === 'both'
        ? 'Gold & Silver market coverage'
        : article.category === 'gold'
        ? 'Gold market coverage'
        : article.category === 'silver'
        ? 'Silver market coverage'
        : 'Market coverage';
    bullets.push(`Reported by ${truncateClean(source, 32)} (${categoryLabel}).`);
  }

  return bullets.slice(0, 3);
}

function parseAiBulletsJson(rawText: string): string[] | null {
  try {
    const match = rawText.match(/\[[\s\S]*\]/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed)) return null;
    const clean = parsed
      .filter((item): item is string => typeof item === 'string')
      .map((s) => ensurePeriod(truncateClean(normalizeText(s).replace(/^[-•*\d.)\s]+/, ''), MAX_BULLET_LENGTH)))
      .filter((s) => s.length >= 10);
    return clean.length >= 2 ? clean.slice(0, 3) : null;
  } catch {
    return null;
  }
}

async function tryGeminiFreeTier(article: BullionNewsItem): Promise<string[] | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey.includes('your-')) return null;

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const prompt = [
      'Summarize the news item below into 2 concise, strictly factual bullet points.',
      'Rules: Use ONLY facts explicitly present in the provided title/description/content. Never invent numbers, names, or claims. Max 75 characters per bullet. Return ONLY a JSON array of strings.',
      `Title: ${article.title}`,
      article.description ? `Description: ${article.description}` : '',
      article.content ? `Content: ${article.content.slice(0, 800)}` : '',
      `Source: ${article.source}`,
    ]
      .filter(Boolean)
      .join('\n');

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 180 },
        }),
        signal: controller.signal,
      }
    );

    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? parseAiBulletsJson(text) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function tryGroqFreeTier(article: BullionNewsItem): Promise<string[] | null> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || apiKey.includes('your-')) return null;

  const defaultModels = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-120b'];
  const configured = process.env.GROQ_MODEL?.trim();
  const modelsToTry = configured
    ? [configured, ...defaultModels.filter((m) => m !== configured)]
    : defaultModels;

  const contentText = [
    `Title: ${article.title}`,
    article.description ? `Description: ${article.description}` : '',
    article.content ? `Content: ${article.content.slice(0, 800)}` : '',
    `Source: ${article.source}`,
  ]
    .filter(Boolean)
    .join('\n');

  for (const model of modelsToTry) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

    try {
      const payload: Record<string, unknown> = {
        model,
        temperature: 0.1,
        max_completion_tokens: 400,
        messages: [
          {
            role: 'system',
            content:
              'Summarize strictly using ONLY facts present in the input. Never invent facts. Return ONLY a JSON array of 2 concise strings (max 75 chars each).',
          },
          { role: 'user', content: contentText },
        ],
      };

      if (model.startsWith('openai/gpt-oss')) {
        payload.reasoning_effort = 'low';
      }

      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (res.status === 404 || res.status === 400) continue;
      if (!res.ok) return null;

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = json.choices?.[0]?.message?.content;
      const bullets = text ? parseAiBulletsJson(text) : null;
      if (bullets) return bullets;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

async function tryNvidiaSummarizer(article: BullionNewsItem): Promise<string[] | null> {
  const apiKey = process.env.NVIDIA_API_KEY?.trim();
  if (!apiKey || apiKey.includes('your-')) return null;

  const defaultModels = [
    'nvidia/nemotron-3.5-lightning-30b-a3b',
    'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
  ];
  const configured = process.env.NVIDIA_MODEL?.trim();
  const modelsToTry = configured
    ? [configured, ...defaultModels.filter((m) => m !== configured)]
    : defaultModels;

  const contentText = [
    `Title: ${article.title}`,
    article.description ? `Description: ${article.description}` : '',
    article.content ? `Content: ${article.content.slice(0, 800)}` : '',
    `Source: ${article.source}`,
  ]
    .filter(Boolean)
    .join('\n');

  for (const model of modelsToTry) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

    try {
      const res = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 300,
          chat_template_kwargs: { enable_thinking: false },
          messages: [
            {
              role: 'system',
              content:
                'Summarize strictly using ONLY facts present in the input. Never invent facts. Return ONLY a JSON array of 2 concise strings (max 75 chars each).',
            },
            { role: 'user', content: contentText },
          ],
        }),
        signal: controller.signal,
      });

      if (res.status === 404 || res.status === 400) continue;
      if (!res.ok) return null;

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = json.choices?.[0]?.message?.content;
      const bullets = text ? parseAiBulletsJson(text) : null;
      if (bullets) return bullets;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

async function tryOpenRouterSummarizer(article: BullionNewsItem): Promise<string[] | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey || apiKey.includes('your-')) return null;

  const defaultModels = ['nvidia/nemotron-3.5-lightning:free', 'openrouter/free'];
  const configured = process.env.OPENROUTER_MODEL?.trim();
  const modelsToTry = configured
    ? [configured, ...defaultModels.filter((m) => m !== configured)]
    : defaultModels;

  const contentText = [
    `Title: ${article.title}`,
    article.description ? `Description: ${article.description}` : '',
    article.content ? `Content: ${article.content.slice(0, 800)}` : '',
    `Source: ${article.source}`,
  ]
    .filter(Boolean)
    .join('\n');

  for (const model of modelsToTry) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL?.trim() || 'https://aurumalert.vercel.app',
          'X-Title': 'Aurum Alert / Volta News',
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 300,
          chat_template_kwargs: { enable_thinking: false },
          messages: [
            {
              role: 'system',
              content:
                'Summarize strictly using ONLY facts present in the input. Never invent facts. Return ONLY a JSON array of 2 concise strings (max 75 chars each).',
            },
            { role: 'user', content: contentText },
          ],
        }),
        signal: controller.signal,
      });

      if (res.status === 404 || res.status === 400) continue;
      if (!res.ok) return null;

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = json.choices?.[0]?.message?.content;
      const bullets = text ? parseAiBulletsJson(text) : null;
      if (bullets) return bullets;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

export async function summarizeArticle(
  article: BullionNewsItem,
  repo: PushRepository = pushRepository
): Promise<ArticleSummary> {
  const nowMs = Date.now();

  // 1. In-memory cache hit
  const memHit = memoryCache.get(article.id);
  if (memHit && new Date(memHit.expiresAt).getTime() > nowMs) {
    return memHit;
  }

  // 2. Persistent DB cache hit (PostgreSQL / fallback store)
  const dbHit = await repo.getCachedSummary(article.id);
  if (dbHit && dbHit.bullets.length >= 2) {
    memoryCache.set(article.id, dbHit);
    return dbHit;
  }

  // 3. Optional free-tier AI summarization (Groq -> NVIDIA Nemotron -> OpenRouter -> Gemini)
  let bullets: string[] | null = null;
  let provider: ArticleSummary['provider'] = 'extractive';

  bullets = await tryGroqFreeTier(article);
  if (bullets) {
    provider = 'groq';
  } else {
    bullets = await tryNvidiaSummarizer(article);
    if (bullets) {
      provider = 'nvidia';
    } else {
      bullets = await tryOpenRouterSummarizer(article);
      if (bullets) {
        provider = 'openrouter';
      } else {
        bullets = await tryGeminiFreeTier(article);
        if (bullets) {
          provider = 'gemini';
        }
      }
    }
  }

  // 4. Deterministic extractive fallback (always succeeds, zero cost, zero hallucination)
  if (!bullets || bullets.length === 0) {
    bullets = generateExtractiveBullets(article);
    provider = 'extractive';
  }

  const nowIso = new Date(nowMs).toISOString();
  const expiresIso = new Date(nowMs + SUMMARY_TTL_MS).toISOString();

  const summary: ArticleSummary = {
    articleId: article.id,
    title: article.title,
    source: article.source,
    link: article.link,
    bullets,
    provider,
    createdAt: nowIso,
    expiresAt: expiresIso,
  };

  memoryCache.set(article.id, summary);
  await repo.saveCachedSummary(summary);
  return summary;
}

/**
 * Formats the 7:00 AM IST Daily News Digest Web Push payload for the top 2 stories.
 * Guarantees UTF-8 byte length stays comfortably inside Web Push 4 KB payload limits.
 */
export function buildDailyDigestPushPayload(
  summaries: ArticleSummary[],
  dateKeyIST: string
): PushNotificationPayload {
  const topTwo = summaries.slice(0, 2);

  const storyBlocks = topTwo.map((story, idx) => {
    const headline = ensurePeriod(truncateClean(story.title, MAX_TITLE_LENGTH));
    const bulletLines = story.bullets
      .slice(0, 2)
      .map((b) => `   • ${truncateClean(b, MAX_BULLET_LENGTH)}`)
      .join('\n');
    return `${idx + 1}. ${headline}\n${bulletLines}`;
  });

  let body = `Today's Top Stories:\n\n${storyBlocks.join('\n\n')}`;

  // Enforce strict payload size cap for Web Push reliability across Android & desktop
  if (Buffer.byteLength(body, 'utf8') > MAX_PUSH_BODY_BYTES) {
    body = `${body.slice(0, 900).trimEnd()}…`;
  }

  const now = Date.now();
  return {
    title: 'Volta Daily News',
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-72.png',
    tag: `volta-daily-news-${dateKeyIST}`,
    timestamp: now,
    renotify: true,
    requireInteraction: false,
    data: {
      url: '/?view=news',
      notificationType: 'daily_digest',
      articleIds: topTwo.map((s) => s.articleId),
      primaryArticleUrl: topTwo[0]?.link,
      sentAt: new Date(now).toISOString(),
    },
    actions: [
      { action: 'open', title: 'Read Top Stories' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };
}

/**
 * Formats a clean, single-story notification card (Angel One / modern Android style).
 * Each story gets its own unique `tag` so Android & desktop stack notifications
 * cleanly one after another instead of overwriting each other.
 */
export function buildSingleStoryPushPayload(
  summary: ArticleSummary,
  options: {
    variant: 'daily' | 'drop' | 'breaking' | 'test';
    storyNumber?: number;
    totalStories?: number;
    dateKeyIST?: string;
  }
): PushNotificationPayload {
  const cleanHeadline = truncateClean(summary.title, MAX_TITLE_LENGTH);
  const bulletLines = summary.bullets
    .slice(0, 2)
    .map((b) => `• ${truncateClean(b, MAX_BULLET_LENGTH)}`)
    .join('\n');

  const sourceTag = truncateClean(summary.source || 'Volta News', 28);
  let title = cleanHeadline;
  let footer = `${sourceTag} · Tap to read`;
  let tag = `volta-drop-${summary.articleId}`;
  let notificationType: PushNotificationPayload['data']['notificationType'] = 'breaking_news';
  let requireInteraction = false;

  if (options.variant === 'daily') {
    const seq =
      options.storyNumber && options.totalStories
        ? `7:00 AM Brief (${options.storyNumber}/${options.totalStories})`
        : '7:00 AM Brief';
    footer = `${sourceTag} · ${seq}`;
    tag = `volta-daily-${options.dateKeyIST || 'today'}-${summary.articleId}`;
    notificationType = 'daily_digest';
  } else if (options.variant === 'breaking') {
    title = `⚡ ${truncateClean(summary.title, MAX_TITLE_LENGTH - 2)}`;
    footer = `${sourceTag} · Breaking Alert`;
    tag = `volta-breaking-${summary.articleId}`;
    notificationType = 'breaking_news';
    requireInteraction = true;
  } else if (options.variant === 'test') {
    footer = `${sourceTag} · Test Notification`;
    tag = `volta-test-${Date.now()}`;
    notificationType = 'test';
  }

  let body = `${bulletLines}\n${footer}`;
  if (Buffer.byteLength(body, 'utf8') > MAX_PUSH_BODY_BYTES) {
    body = `${body.slice(0, 600).trimEnd()}…`;
  }

  const now = Date.now();
  return {
    title,
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-72.png',
    tag,
    timestamp: now,
    renotify: true,
    requireInteraction,
    data: {
      url: `/?view=news&story=${encodeURIComponent(summary.articleId)}`,
      notificationType,
      articleIds: [summary.articleId],
      primaryArticleUrl: summary.link,
      sentAt: new Date(now).toISOString(),
    },
    actions: [
      { action: 'open', title: 'Read Story' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };
}

/**
 * Formats a Breaking News Web Push payload for a single high-importance story.
 */
export function buildBreakingNewsPushPayload(
  summary: ArticleSummary
): PushNotificationPayload {
  return buildSingleStoryPushPayload(summary, { variant: 'breaking' });
}
