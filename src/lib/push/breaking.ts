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
    // Extract first line of body (headline) for similarity deduplication
    const firstLine = log.body.split('\n')[0] || log.title;
    recentTitles.push(firstLine);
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
