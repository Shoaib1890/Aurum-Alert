import crypto from 'crypto';
import { BullionNewsItem, BullionNewsFeed, NewsCategory } from './types';

const NEWS_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes server-side cache
const FETCH_TIMEOUT_MS = 5000; // 5 seconds max so news never stalls alerts

const RSS_FEEDS = [
  // Primary India + Global Gold & Bullion feed
  'https://news.google.com/rss/search?q=(gold+price+OR+bullion+OR+MCX+gold+OR+24k+gold)+when:7d&hl=en-IN&gl=IN&ceid=IN:en',
  // Dedicated Silver market feed so Silver filter always has fresh articles
  'https://news.google.com/rss/search?q=(silver+price+OR+MCX+silver+OR+silver+bullion)+when:7d&hl=en-IN&gl=IN&ceid=IN:en',
];

interface CachedNews {
  items: BullionNewsItem[];
  timestamp: number;
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/&#8216;|&lsquo;/g, "'")
    .replace(/&#8220;|&ldquo;/g, '"')
    .replace(/&#8221;|&rdquo;/g, '"')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#8212;|&mdash;/g, '—')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripTrailingSource(title: string, source: string): string {
  if (!source) return title;
  const suffix = ` - ${source}`;
  if (title.endsWith(suffix)) {
    return title.slice(0, -suffix.length).trim();
  }
  const lastDash = title.lastIndexOf(' - ');
  if (lastDash > 25 && title.length - lastDash < 40) {
    return title.slice(0, lastDash).trim();
  }
  return title;
}

export function classifyHeadline(title: string): NewsCategory {
  const lower = title.toLowerCase();
  const hasGold = /\b(gold|xau|24k|22k|sovereign gold|sgb)\b/.test(lower);
  const hasSilver = /\b(silver|xag|chandi)\b/.test(lower);

  if (hasGold && hasSilver) return 'both';
  if (hasSilver) return 'silver';
  if (hasGold) return 'gold';
  return 'market';
}

export function stripHtmlTags(html: string): string {
  return decodeHtmlEntities(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function selectTopNewsStories(
  news: BullionNewsItem[],
  count = 2
): BullionNewsItem[] {
  if (news.length === 0 || count <= 0) return [];

  // Prefer complete (non-truncated) headlines from distinct publishers
  const isTruncated = (t: string) => /(\.\.\.|…)\s*$/.test(t.trim());
  const orderedNews = [
    ...news.filter((item) => !isTruncated(item.title)),
    ...news.filter((item) => isTruncated(item.title)),
  ];

  const selected: BullionNewsItem[] = [];
  const usedSources = new Set<string>();

  for (const item of orderedNews) {
    const srcKey = item.source.toLowerCase();
    if (usedSources.has(srcKey)) continue;
    usedSources.add(srcKey);
    selected.push(item);
    if (selected.length >= count) break;
  }

  // If fewer than `count` distinct publishers exist, fill from remaining stories
  if (selected.length < count) {
    const selectedIds = new Set(selected.map((s) => s.id));
    for (const item of orderedNews) {
      if (selectedIds.has(item.id)) continue;
      selected.push(item);
      selectedIds.add(item.id);
      if (selected.length >= count) break;
    }
  }

  return selected;
}

export function parseRssXml(xml: string): BullionNewsItem[] {
  const items: BullionNewsItem[] = [];
  const itemMatches = xml.matchAll(/<item>([\s\S]*?)<\/item>/g);

  for (const match of itemMatches) {
    const block = match[1];
    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1];
    const rawLink = block.match(/<link>([\s\S]*?)<\/link>/)?.[1];
    const rawPubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1];
    const rawSource = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1];
    const rawDescription = block.match(/<description>([\s\S]*?)<\/description>/)?.[1];

    if (!rawTitle || !rawLink) continue;

    const source = rawSource ? decodeHtmlEntities(rawSource) : 'Market Wire';
    const cleanTitle = stripTrailingSource(decodeHtmlEntities(rawTitle), source);
    const link = decodeHtmlEntities(rawLink);
    const cleanDescription = rawDescription ? stripHtmlTags(rawDescription) : undefined;

    if (!cleanTitle || !link) continue;

    const parsedDate = rawPubDate ? new Date(rawPubDate.trim()) : new Date();
    const publishedAt = isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const id = crypto
      .createHash('sha256')
      .update(`${link}|${cleanTitle}|${source}`)
      .digest('hex')
      .slice(0, 16);

    items.push({
      id,
      title: cleanTitle,
      link,
      source,
      publishedAt,
      category: classifyHeadline(cleanTitle),
      ...(cleanDescription ? { description: cleanDescription } : {}),
    });
  }

  return items;
}

export class BullionNewsService {
  private cache: CachedNews | null = null;

  private async fetchSingleFeed(url: string): Promise<BullionNewsItem[]> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'AurumAlert/2.0 (+https://aurumalert.vercel.app)',
          Accept: 'application/rss+xml, application/xml, text/xml',
        },
        signal: controller.signal,
        next: { revalidate: 900 },
      });

      if (!response.ok) {
        return [];
      }

      const xml = await response.text();
      return parseRssXml(xml);
    } catch {
      return [];
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Fetches latest India & global Gold/Silver market headlines (100% free RSS).
   * Never throws — returns cached items or an empty array on failure so callers stay resilient.
   */
  public async getLatestNews(options: {
    limit?: number;
    category?: 'all' | 'gold' | 'silver';
    forceRefresh?: boolean;
  } = {}): Promise<BullionNewsFeed> {
    const limit = options.limit ?? 16;
    const category = options.category ?? 'all';
    const now = Date.now();

    let allItems: BullionNewsItem[] = [];
    let isCached = false;

    if (
      this.cache &&
      !options.forceRefresh &&
      now - this.cache.timestamp < NEWS_CACHE_TTL_MS
    ) {
      allItems = this.cache.items;
      isCached = true;
    } else {
      const results = await Promise.all(
        RSS_FEEDS.map((url) => this.fetchSingleFeed(url))
      );

      const merged = results.flat();

      // Deduplicate by normalized lowercase title prefix and drop broken truncated fragments
      const seenTitles = new Set<string>();
      const sourceCount = new Map<string, number>();
      const unique: BullionNewsItem[] = [];

      // Sort merged pool newest-first before selecting diverse headlines
      merged.sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );

      for (const item of merged) {
        const key = item.title
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
          .slice(0, 42);
        const srcKey = item.source.toLowerCase();

        // Skip duplicates and cap any single publisher to max 2 headlines for feed diversity
        if (seenTitles.has(key)) continue;
        if ((sourceCount.get(srcKey) ?? 0) >= 2) continue;

        seenTitles.add(key);
        sourceCount.set(srcKey, (sourceCount.get(srcKey) ?? 0) + 1);
        unique.push(item);
      }

      if (unique.length > 0) {
        allItems = unique.slice(0, 30);
        this.cache = { items: allItems, timestamp: now };
      } else if (this.cache) {
        allItems = this.cache.items;
        isCached = true;
      }
    }

    const filtered = allItems.filter((item) => {
      if (category === 'all') return true;
      if (category === 'gold') return item.category === 'gold' || item.category === 'both';
      if (category === 'silver') return item.category === 'silver' || item.category === 'both';
      return true;
    });

    return {
      items: filtered.slice(0, limit),
      updatedAt: new Date(this.cache?.timestamp ?? now).toISOString(),
      isCached,
    };
  }
}

export const bullionNewsService = new BullionNewsService();
