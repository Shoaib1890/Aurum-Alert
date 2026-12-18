import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as webpushNs from 'web-push';
const webpush =
  (webpushNs as unknown as { default?: typeof webpushNs }).default ?? webpushNs;
import { BullionNewsItem } from '@/lib/news/types';
import { parseRssXml, selectTopNewsStories } from '@/lib/news/service';
import { PushRepository } from '@/lib/push/repository';
import {
  buildDailyDigestPushPayload,
  buildSingleStoryPushPayload,
  generateExtractiveBullets,
  summarizeArticle,
} from '@/lib/push/summarizer';
import {
  assessBreakingImportance,
  selectBreakingCandidate,
  selectPeriodicDropCandidate,
} from '@/lib/push/breaking';
import { validatePushSubscriptionInput } from '@/lib/push/security';
import { WebPushNotificationService } from '@/lib/push/service';

function makeTempStorePath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'volta-push-test-'));
  return path.join(dir, 'web-push-store.json');
}

const SAMPLE_NEWS: BullionNewsItem[] = [
  {
    id: 'story_rbi_001',
    title: 'RBI announces new banking regulations for gold loans',
    description:
      'New lending guidelines introduced by the Reserve Bank of India. Banks must comply with updated loan-to-value requirements starting next quarter.',
    link: 'https://news.example.com/rbi-banking',
    source: 'Reuters',
    publishedAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    category: 'gold',
  },
  {
    id: 'story_gold_002',
    title: 'Gold prices reach a new all-time high across Indian markets',
    description:
      'International bullion prices rose 2.8% overnight on safe-haven demand. Domestic 24K market rates reflect the sharp increase across Mumbai and Delhi.',
    link: 'https://news.example.com/gold-high',
    source: 'Livemint',
    publishedAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    category: 'gold',
  },
  {
    id: 'story_opinion_003',
    title: 'Opinion: Should you buy silver coins this weekend?',
    description: 'A personal finance column discussing long-term portfolio allocation.',
    link: 'https://news.example.com/silver-opinion',
    source: 'Moneycontrol',
    publishedAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    category: 'silver',
  },
];

const VALID_P256DH = 'A'.repeat(87);
const VALID_AUTH = 'B'.repeat(22);

describe('Web Push Notification System', () => {
  const originalEnv = { ...process.env };
  let tempFile: string;
  let repo: PushRepository;

  beforeEach(() => {
    const keys = webpush.generateVAPIDKeys();
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = keys.publicKey;
    process.env.VAPID_PRIVATE_KEY = keys.privateKey;
    process.env.VAPID_SUBJECT = 'mailto:test@volta.news';
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;

    tempFile = makeTempStorePath();
    repo = new PushRepository({ localFilePath: tempFile });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    try {
      fs.rmSync(path.dirname(tempFile), { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  });

  it('validates push subscription payloads and blocks SSRF/insecure endpoints', () => {
    const valid = validatePushSubscriptionInput({
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
      userId: 'user_42',
    });
    expect(valid.valid).toBe(true);
    expect(valid.data?.userId).toBe('user_42');

    const insecure = validatePushSubscriptionInput({
      endpoint: 'http://fcm.googleapis.com/fcm/send/abc123',
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
    });
    expect(insecure.valid).toBe(false);

    const ssrf = validatePushSubscriptionInput({
      endpoint: 'https://127.0.0.1/internal',
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
    });
    expect(ssrf.valid).toBe(false);

    const badKeys = validatePushSubscriptionInput({
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
      keys: { p256dh: 'short', auth: 'bad' },
    });
    expect(badKeys.valid).toBe(false);
  });

  it('persists multiple device subscriptions per user, updates preferences, and unsubscribes cleanly', async () => {
    const androidSub = await repo.upsertSubscription({
      endpoint: 'https://fcm.googleapis.com/fcm/send/device-android-1',
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
      userId: 'user_volta_1',
      deviceLabel: 'Android · Chrome',
    });

    const desktopSub = await repo.upsertSubscription({
      endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/device-desktop-2',
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
      userId: 'user_volta_1',
      deviceLabel: 'Windows · Firefox',
    });

    expect(androidSub.id).not.toBe(desktopSub.id);

    const userDevices = await repo.listActiveSubscriptions({ userId: 'user_volta_1' });
    expect(userDevices).toHaveLength(2);

    await repo.updateSubscriptionPreferences(desktopSub.endpoint, {
      breakingNewsEnabled: false,
    });

    const breakingSubs = await repo.listActiveSubscriptions({ breakingNewsOnly: true });
    expect(breakingSubs).toHaveLength(1);
    expect(breakingSubs[0].endpoint).toBe(androidSub.endpoint);

    const removed = await repo.deleteSubscriptionByEndpoint(androidSub.endpoint);
    expect(removed).toBe(true);
    expect(await repo.listActiveSubscriptions()).toHaveLength(1);
  });

  it('extracts RSS descriptions, generates grounded extractive bullets, and caches summaries', async () => {
    const xml = `
      <rss version="2.0"><channel>
        <item>
          <title>Gold surges to fresh record - Livemint</title>
          <link>https://news.example.com/g1</link>
          <description><![CDATA[<p>International bullion prices surged 2.4% on Fed rate cues. Domestic rates crossed ₹1.15 lakh per 10g.</p>]]></description>
          <pubDate>Wed, 16 Dec 2026 06:00:00 GMT</pubDate>
          <source>Livemint</source>
        </item>
      </channel></rss>
    `;

    const parsed = parseRssXml(xml);
    expect(parsed[0].description).toContain('International bullion prices surged 2.4%');

    const bullets = generateExtractiveBullets(SAMPLE_NEWS[0]);
    expect(bullets.length).toBeGreaterThanOrEqual(2);
    expect(bullets.length).toBeLessThanOrEqual(3);
    expect(bullets.join(' ')).toMatch(/guidelines|comply|Reserve Bank/i);

    const first = await summarizeArticle(SAMPLE_NEWS[0], repo);
    expect(first.provider).toBe('extractive');

    const cached = await repo.getCachedSummary(SAMPLE_NEWS[0].id);
    expect(cached?.articleId).toBe(SAMPLE_NEWS[0].id);
    expect(cached?.bullets).toEqual(first.bullets);
  });

  it('formats Daily 7 AM IST Digest with top 2 stories and stays well inside Web Push byte limits', async () => {
    const topTwo = selectTopNewsStories(SAMPLE_NEWS, 2);
    expect(topTwo).toHaveLength(2);

    const summaries = await Promise.all(topTwo.map((a) => summarizeArticle(a, repo)));
    const payload = buildDailyDigestPushPayload(summaries, '2026-12-18');

    expect(payload.title).toBe('Volta Daily News');
    expect(payload.body).toContain("Today's Top Stories:");
    expect(payload.body).toContain('1. ');
    expect(payload.body).toContain('2. ');
    expect(payload.body).toContain('• ');
    expect(payload.data.url).toBe('/?view=news');
    expect(Buffer.byteLength(JSON.stringify(payload), 'utf8')).toBeLessThan(3500);
  });

  it('delivers 7 AM top 2 stories as 2 individual notifications, removes 410 expired subscriptions, and deduplicates same-day sends', async () => {
    await repo.upsertSubscription({
      endpoint: 'https://fcm.googleapis.com/fcm/send/healthy-1',
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
    });
    await repo.upsertSubscription({
      endpoint: 'https://fcm.googleapis.com/fcm/send/expired-410',
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
    });
    await repo.upsertSubscription({
      endpoint: 'https://fcm.googleapis.com/fcm/send/healthy-2',
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
    });

    const sentTags: string[] = [];
    const sendMock = vi.fn(async (sub: { endpoint: string }, rawPayload: string) => {
      const parsed = JSON.parse(rawPayload) as { tag: string };
      sentTags.push(parsed.tag);
      if (sub.endpoint.includes('expired-410')) {
        const err = Object.assign(new Error('Subscription expired'), { statusCode: 410 });
        throw err;
      }
      return undefined;
    });

    const service = new WebPushNotificationService({
      repository: repo,
      transport: sendMock,
    });

    const res = await service.sendDailyNewsDigest(SAMPLE_NEWS, {
      dateKeyIST: '2026-12-18',
      staggerDelayMs: 0,
    });

    expect(res.success).toBe(true);
    expect(res.status).toBe('sent');
    expect(res.totalSubscriptions).toBe(3);
    // Story #1 hits 3 subs (2 delivered, 1 expired 410 removed); Story #2 hits remaining 2 healthy subs (2 delivered)
    expect(res.deliveredCount).toBe(4);
    expect(res.failedCount).toBe(1);
    expect(res.expiredRemovedCount).toBe(1);
    expect(res.payloads).toHaveLength(2);
    expect(res.payloads?.[0].tag).not.toBe(res.payloads?.[1].tag);
    expect(new Set(sentTags).size).toBe(2);

    // Expired subscription must be automatically pruned from DB
    const remaining = await repo.listActiveSubscriptions();
    expect(remaining).toHaveLength(2);
    expect(remaining.some((s) => s.endpoint.includes('expired-410'))).toBe(false);

    // Duplicate same-day 7 AM run must be skipped
    const duplicateRun = await service.sendDailyNewsDigest(SAMPLE_NEWS, {
      dateKeyIST: '2026-12-18',
      staggerDelayMs: 0,
    });
    expect(duplicateRun.status).toBe('skipped_duplicate');
    expect(sendMock).toHaveBeenCalledTimes(5);
  });

  it('sends periodic single-story drops throughout active IST hours without repeating 7 AM stories', async () => {
    const freshStory: BullionNewsItem = {
      id: 'story_drop_fresh_004',
      title: 'MCX silver futures climb steadily on industrial electronics demand',
      description:
        'Industrial demand from solar and EV makers boosted domestic silver contracts by 1.4% in midday trade.',
      link: 'https://news.example.com/silver-drop',
      source: 'Business Standard',
      publishedAt: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
      category: 'silver',
    };

    const singleCard = buildSingleStoryPushPayload(
      await summarizeArticle(freshStory, repo),
      { variant: 'drop' }
    );
    expect(singleCard.title).toContain('MCX silver futures');
    expect(singleCard.body).toContain('• ');
    expect(singleCard.body).toContain('Business Standard');

    // Active IST hour: 12:30 PM IST (07:00 UTC)
    const middayIST = new Date('2026-12-18T07:00:00Z').getTime();
    // Quiet IST hour: 02:30 AM IST (21:00 UTC previous day)
    const nightIST = new Date('2026-12-17T21:00:00Z').getTime();

    const nightCheck = selectPeriodicDropCandidate([freshStory], [], {
      nowMs: nightIST,
    });
    expect(nightCheck.article).toBeNull();
    expect(nightCheck.skippedReason).toBe('outside_active_ist_hours');

    // Simulate 7:00 AM brief already sent SAMPLE_NEWS[0] & SAMPLE_NEWS[1]
    const sevenAmLog = await repo.recordDispatchLog({
      notificationType: 'daily_digest',
      dedupKey: 'daily:2026-12-18',
      title: `${SAMPLE_NEWS[0].title} | ${SAMPLE_NEWS[1].title}`,
      body: SAMPLE_NEWS[0].title,
      articleIds: [SAMPLE_NEWS[0].id, SAMPLE_NEWS[1].id],
      totalSubscriptions: 1,
      deliveredCount: 2,
      failedCount: 0,
      expiredRemovedCount: 0,
    });

    // 3.5 hours after 7 AM log -> must pick ONLY unseen freshStory (never repeat 7 AM or opinion!)
    const picked = selectPeriodicDropCandidate(
      [...SAMPLE_NEWS, freshStory],
      [{ ...sevenAmLog, createdAt: new Date(middayIST - 210 * 60 * 1000).toISOString() }],
      { nowMs: middayIST, randomFn: () => 0.1 }
    );
    expect(picked.article?.id).toBe(freshStory.id);

    // Within 90m cooldown -> must skip
    const tooSoon = selectPeriodicDropCandidate(
      [...SAMPLE_NEWS, freshStory],
      [{ ...sevenAmLog, createdAt: new Date(middayIST - 30 * 60 * 1000).toISOString() }],
      { nowMs: middayIST }
    );
    expect(tooSoon.article).toBeNull();
    expect(tooSoon.skippedReason).toBe('drop_cooldown_active');
  });

  it('filters breaking news by importance, prevents opinion spam, and enforces cooldown/deduplication', async () => {
    const highImpact = assessBreakingImportance(SAMPLE_NEWS[0]);
    const opinion = assessBreakingImportance(SAMPLE_NEWS[2]);

    expect(highImpact.isBreaking).toBe(true);
    expect(highImpact.score).toBeGreaterThanOrEqual(60);
    expect(opinion.isBreaking).toBe(false);

    await repo.upsertSubscription({
      endpoint: 'https://fcm.googleapis.com/fcm/send/breaking-sub-1',
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
    });

    const sendMock = vi.fn(async () => undefined);
    const service = new WebPushNotificationService({
      repository: repo,
      transport: sendMock,
    });

    const first = await service.checkAndSendBreakingNews(SAMPLE_NEWS);
    expect(first.status).toBe('sent');
    expect(first.deliveredCount).toBe(1);

    // Immediate re-check should be blocked by cooldown
    const second = await service.checkAndSendBreakingNews(SAMPLE_NEWS);
    expect(second.status).toBe('no_stories');
    expect(second.skippedReason).toBe('breaking_cooldown_active');

    // Near-duplicate story from another outlet after cooldown should still be deduplicated
    const nearDuplicateArticle: BullionNewsItem = {
      ...SAMPLE_NEWS[0],
      id: 'story_rbi_duplicate_outlet',
      source: 'Economic Times',
      title: 'RBI announces new banking regulations for gold loans across India',
      publishedAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
    };
    const recentLogs = await repo.getRecentDispatchLogs('breaking_news', 24);
    const { candidate } = selectBreakingCandidate([nearDuplicateArticle], recentLogs, {
      nowMs: Date.now() + 3 * 60 * 60 * 1000 + 5 * 60 * 1000,
    });
    expect(candidate).toBeNull();
  });

  it('delivers test notifications strictly to the registered endpoint', async () => {
    const endpoint = 'https://fcm.googleapis.com/fcm/send/test-device';
    await repo.upsertSubscription({
      endpoint,
      keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
    });

    const sendMock = vi.fn(async () => undefined);
    const service = new WebPushNotificationService({
      repository: repo,
      transport: sendMock,
    });

    const okRes = await service.sendTestNotificationToEndpoint(endpoint, SAMPLE_NEWS);
    expect(okRes.success).toBe(true);
    expect(okRes.deliveredCount).toBe(1);
    expect(sendMock).toHaveBeenCalledTimes(1);

    const missingRes = await service.sendTestNotificationToEndpoint(
      'https://fcm.googleapis.com/fcm/send/unregistered',
      SAMPLE_NEWS
    );
    expect(missingRes.success).toBe(false);
    expect(missingRes.status).toBe('no_subscriptions');
  });
});
