import { BullionNewsItem } from '@/lib/news/types';
import { PushDispatchLog } from './types';

export interface BreakingNewsAssessment {
  article: BullionNewsItem;
  score: number;
  reasons: string[];
  isBreaking: boolean;
}

const DEFAULT_BREAKING_THRESHOLD = 60;
const DEFAULT_MAX_AGE_MINUTES = 120; // Only consider news published within the last 2 hours
const DEFAULT_COOLDOWN_MINUTES = 120; // Minimum 2 hours between breaking alerts
const DEFAULT_MAX_PER_24H = 3; // Cap at 3 breaking notifications per 24 hours to prevent spam

const HIGH_IMPACT_PATTERNS: Array<{ pattern: RegExp; weight: number; label: string }> = [
  {
    pattern: /\b(breaking|urgent|flash|emergency|alert)\b/i,
    weight: 28,
    label: 'breaking_signal',
  },
  {
    pattern: /\b(rbi|reserve bank|federal reserve|us fed|central bank|mpc|sebi|finance ministry|budget)\b/i,
    weight: 26,
    label: 'policy_regulator',
  },
  {
    pattern: /\b(rate cut|rate hike|repo rate|interest rate|customs duty|import duty|gst|tariff|sanctions|regulations?|guidelines|directive|policy decision)\b/i,
    weight: 26,
    label: 'macro_policy_change',
  },
  {
    pattern: /\b(all[- ]time high|record high|record peak|fresh peak|historic high|multi[- ]year high)\b/i,
    weight: 26,
    label: 'record_price_move',
  },
  {
    pattern: /\b(crash|plunge|plunges|tumbles|slumps|soars|skyrockets|surges|spikes)\b/i,
    weight: 22,
    label: 'sharp_volatility',
  },
  {
    pattern: /\b(war|conflict|crisis|ban|halts?|suspends?|sovereign gold bond|sgb)\b/i,
    weight: 20,
    label: 'high_impact_event',
  },
];

const REPUTABLE_SOURCES = /\b(reuters|bloomberg|livemint|mint|economic times|financial express|business standard|cnbc|ndtv|the hindu|times of india|moneycontrol|pti)\b/i;

const NOISE_OR_OPINION_PATTERNS =
  /\b(opinion|editorial|horoscope|astrology|quiz|poll|should you buy|how to invest|tips|explainer|review|predictions? for 20\d\d|price today in)\b/i;

function normalizedWordSet(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

export function titleJaccardSimilarity(titleA: string, titleB: string): number {
  const a = normalizedWordSet(titleA);
  const b = normalizedWordSet(titleB);
  if (a.size === 0 || b.size === 0) return 0;

  let intersection = 0;
  for (const word of a) {
    if (b.has(word)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Evaluates a single article's breaking-news importance score.
 * Pure, deterministic function suitable for unit testing.
 */
export function assessBreakingImportance(
  article: BullionNewsItem,
  options: { nowMs?: number; maxAgeMinutes?: number; threshold?: number } = {}
): BreakingNewsAssessment {
  const nowMs = options.nowMs ?? Date.now();
  const maxAgeMinutes = options.maxAgeMinutes ?? DEFAULT_MAX_AGE_MINUTES;
  const threshold = options.threshold ?? DEFAULT_BREAKING_THRESHOLD;

  const reasons: string[] = [];
  let score = 0;

  // 1. Recency gate
  const publishedMs = new Date(article.publishedAt).getTime();
  const ageMinutes = isNaN(publishedMs) ? Infinity : (nowMs - publishedMs) / 60000;

  if (ageMinutes < -15 || ageMinutes > maxAgeMinutes) {
    return {
      article,
      score: 0,
      reasons: ['outside_recency_window'],
      isBreaking: false,
    };
  }

  if (ageMinutes <= 30) {
    score += 18;
    reasons.push('very_recent_30m');
  } else if (ageMinutes <= 60) {
    score += 12;
    reasons.push('recent_60m');
  } else {
    score += 6;
    reasons.push('recent_120m');
  }

  // 2. Opinion / noise penalty
  const combinedText = `${article.title} ${article.description || ''}`;
  if (NOISE_OR_OPINION_PATTERNS.test(article.title)) {
    score -= 40;
    reasons.push('opinion_or_routine_penalty');
  }

  // 3. High-impact signal keywords
  for (const rule of HIGH_IMPACT_PATTERNS) {
    if (rule.pattern.test(combinedText)) {
      score += rule.weight;
      reasons.push(rule.label);
    }
  }

  // 4. Quantitative shock bonus (e.g., >3% move or ₹2,000+ move)
  const pctMatch = combinedText.match(/(\d+(?:\.\d+)?)\s*%/);
  if (pctMatch && parseFloat(pctMatch[1]) >= 2.5) {
    score += 14;
    reasons.push('large_percentage_move');
  }

  // 5. Reputable publisher credibility boost
  if (REPUTABLE_SOURCES.test(article.source)) {
    score += 10;
    reasons.push('reputable_source');
  }

  return {
    article,
    score: Math.max(0, score),
    reasons,
    isBreaking: score >= threshold,
  };
}

export function getISTHour(date: Date = new Date()): number {
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  }).format(date);
  return parseInt(hourStr, 10);
}

/**
 * Selects 1 fresh, unseen news article for periodic "from time to time" single-story drops.
 * Enforces:
 * - Active IST waking hours (08:00–22:00 IST) so users aren't woken at night
 * - Daily cap (default max 6 drops per 24h)
 * - Natural randomized spacing between `minIntervalMinutes` (90m) and `maxIntervalMinutes` (180m)
 * - Zero repeats: skips any article ID or near-duplicate title sent in the last 24h (including 7 AM stories)
 * - Skips noisy opinion/astrology/quiz items
 */
export function selectPeriodicDropCandidate(
  articles: BullionNewsItem[],
  recentAllLogs: PushDispatchLog[],
  options: {
    nowMs?: number;
    force?: boolean;
    minIntervalMinutes?: number;
    maxIntervalMinutes?: number;
    maxDropsPer24h?: number;
    activeStartHourIST?: number;
    activeEndHourIST?: number;
    randomFn?: () => number;
  } = {}
): {
  article: BullionNewsItem | null;
  skippedReason?: string;
} {
  const nowMs = options.nowMs ?? Date.now();
  const force = options.force === true;
  const minInterval = options.minIntervalMinutes ?? 90;
  const maxInterval = options.maxIntervalMinutes ?? 180;
  const maxDrops = options.maxDropsPer24h ?? 6;
  const startHour = options.activeStartHourIST ?? 8;
  const endHour = options.activeEndHourIST ?? 22;
  const randomFn = options.randomFn ?? Math.random;

  if (!force) {
    const currentIstHour = getISTHour(new Date(nowMs));
    if (currentIstHour < startHour || currentIstHour >= endHour) {
      return { article: null, skippedReason: 'outside_active_ist_hours' };
    }

    const dropAndBreakingLogs = recentAllLogs.filter(
      (log) => log.notificationType === 'breaking_news'
    );
    if (dropAndBreakingLogs.length >= maxDrops) {
      return { article: null, skippedReason: 'daily_drop_cap_reached' };
    }

    // Measure time since the most recent notification of ANY type (7 AM brief or drop)
    const sortedLogs = [...recentAllLogs].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const lastLog = sortedLogs[0];
    if (lastLog) {
      const elapsedMinutes = (nowMs - new Date(lastLog.createdAt).getTime()) / 60000;
      if (elapsedMinutes < minInterval) {
        return { article: null, skippedReason: 'drop_cooldown_active' };
      }
      if (elapsedMinutes < maxInterval) {
        // Organic randomized drop probability scales from 0.25 at 90m -> 1.0 at 180m
        const progress = (elapsedMinutes - minInterval) / Math.max(1, maxInterval - minInterval);
        const dropProbability = 0.25 + progress * 0.75;
        if (randomFn() > dropProbability) {
          return { article: null, skippedReason: 'random_interval_deferred' };
        }
      }
    }
  }

  // Deduplicate against all articles already pushed in the last 24h (7 AM + drops + breaking)
  const sentArticleIds = new Set<string>();
  const recentTitles: string[] = [];
  for (const log of recentAllLogs) {
    for (const id of log.articleIds) sentArticleIds.add(id);
    if (log.title) recentTitles.push(log.title);
    const firstBodyLine = log.body.split('\n')[0];
    if (firstBodyLine) recentTitles.push(firstBodyLine);
  }

  const isTruncated = (t: string) => /(\.\.\.|…)\s*$/.test(t.trim());

  const candidates = articles
    .filter((a) => !sentArticleIds.has(a.id))
    .filter((a) => !NOISE_OR_OPINION_PATTERNS.test(a.title))
    .filter(
      (a) =>
        !recentTitles.some((prev) => titleJaccardSimilarity(prev, a.title) >= 0.45)
    );

  if (candidates.length === 0) {
    return { article: null, skippedReason: 'no_unseen_stories_available' };
  }

  // Prefer complete (non-truncated) headlines, then newest published first
  candidates.sort((a, b) => {
    const truncDiff = Number(isTruncated(a.title)) - Number(isTruncated(b.title));
    if (truncDiff !== 0) return truncDiff;
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });

  return { article: candidates[0] };
}

/**
 * Selects the single highest-importance breaking candidate while enforcing:
 * - Minimum importance threshold
 * - Cooldown window since last breaking push
 * - Daily breaking cap (max 3 / 24h)
 * - Exact article ID deduplication
 * - Near-duplicate story deduplication (Jaccard similarity against recent breaking titles)
 */
export function selectBreakingCandidate(
  articles: BullionNewsItem[],
  recentBreakingLogs: PushDispatchLog[],
  options: {
    nowMs?: number;
    maxAgeMinutes?: number;
    threshold?: number;
    cooldownMinutes?: number;
    maxPer24h?: number;
  } = {}
): {
  candidate: BreakingNewsAssessment | null;
  skippedReason?: string;
} {
  const nowMs = options.nowMs ?? Date.now();
  const cooldownMinutes = options.cooldownMinutes ?? DEFAULT_COOLDOWN_MINUTES;
  const maxPer24h = options.maxPer24h ?? DEFAULT_MAX_PER_24H;

  if (recentBreakingLogs.length >= maxPer24h) {
    return { candidate: null, skippedReason: 'daily_breaking_cap_reached' };
  }

  const mostRecentLog = recentBreakingLogs[0];
  if (mostRecentLog) {
    const minutesSinceLast =
      (nowMs - new Date(mostRecentLog.createdAt).getTime()) / 60000;
    if (minutesSinceLast < cooldownMinutes) {
      return { candidate: null, skippedReason: 'breaking_cooldown_active' };
    }
  }

  const sentArticleIds = new Set<string>();
  const recentTitles: string[] = [];

  for (const log of recentBreakingLogs) {
    for (const id of log.articleIds) sentArticleIds.add(id);
    if (log.title) recentTitles.push(log.title);
    const firstLine = log.body.split('\n')[0];
    if (firstLine) recentTitles.push(firstLine);
  }

  const eligible: BreakingNewsAssessment[] = [];

  for (const article of articles) {
    if (sentArticleIds.has(article.id)) continue;

    const isSimilarToRecent = recentTitles.some(
      (prevTitle) => titleJaccardSimilarity(prevTitle, article.title) >= 0.45
    );
    if (isSimilarToRecent) continue;

    const assessment = assessBreakingImportance(article, options);
    if (assessment.isBreaking) {
      eligible.push(assessment);
    }
  }

  if (eligible.length === 0) {
    return { candidate: null, skippedReason: 'no_breaking_stories_detected' };
  }

  eligible.sort((a, b) => b.score - a.score);
  return { candidate: eligible[0] };
}
