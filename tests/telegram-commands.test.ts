import { describe, it, expect, vi } from 'vitest';
import {
  parseTelegramCommand,
  executeTelegramCommand,
  CommandExecutorDeps,
} from '@/lib/telegram/commands';
import { TelegramNotificationService } from '@/lib/telegram/service';
import { BullionOverview } from '@/types/bullion';

const MOCK_OVERVIEW: BullionOverview = {
  hasData: true,
  lastSuccessfulSync: '2026-12-09T01:30:00Z',
  nextScheduledSync: '07:00 AM IST',
  marketStatus: 'open',
  providerName: 'COMEX Live (Auto-Failover)',
  sourceNotice: 'Test feed',
  rates: {
    gold_24k: {
      metalType: 'gold_24k',
      metalName: '24K Fine Gold',
      purity: '99.9%',
      price: 113392,
      currency: 'INR',
      unit: '10g',
      changeAmount: 1869,
      changePercentage: 1.68,
      previousClose: 111523,
      tradingDate: '2026-12-09T01:30:00Z',
      source: 'test',
      isAvailable: true,
      updatedAt: '2026-12-09T01:30:00Z',
    },
    gold_22k: {
      metalType: 'gold_22k',
      metalName: '22K Standard Gold',
      purity: '91.6%',
      price: 103943,
      currency: 'INR',
      unit: '10g',
      changeAmount: 1713,
      changePercentage: 1.68,
      previousClose: 102230,
      tradingDate: '2026-12-09T01:30:00Z',
      source: 'test',
      isAvailable: true,
      updatedAt: '2026-12-09T01:30:00Z',
    },
    silver: {
      metalType: 'silver',
      metalName: 'Fine Silver 999',
      purity: '99.9%',
      price: 138306,
      currency: 'INR',
      unit: '1kg',
      changeAmount: 1244,
      changePercentage: 0.91,
      previousClose: 137062,
      tradingDate: '2026-12-09T01:30:00Z',
      source: 'test',
      isAvailable: true,
      updatedAt: '2026-12-09T01:30:00Z',
    },
  },
};

describe('Telegram Interactive Command Parser & Executor', () => {
  it('ignores non-command group messages completely', () => {
    expect(parseTelegramCommand('good morning everyone')).toBeNull();
    expect(parseTelegramCommand('gold is up today')).toBeNull();
    expect(parseTelegramCommand('')).toBeNull();
    expect(parseTelegramCommand(undefined)).toBeNull();
  });

  it('parses basic commands and strips @BotUsername group suffixes', () => {
    expect(parseTelegramCommand('/gold')).toEqual({ type: 'gold' });
    expect(parseTelegramCommand('/gold@AurumAlert_shoaib_bot')).toEqual({ type: 'gold' });
    expect(parseTelegramCommand('/silver@AurumAlert_shoaib_bot')).toEqual({ type: 'silver' });
    expect(parseTelegramCommand('/NEWS')).toEqual({ type: 'news' });
    expect(parseTelegramCommand('/rates')).toEqual({ type: 'rates' });
  });

  it('parses /calc weight, units (g, kg, tola), metal purity, and optional making %', () => {
    const spot22 = parseTelegramCommand('/calc 10g 22k');
    expect(spot22).toMatchObject({
      type: 'calc',
      grams: 10,
      metal: 'gold_22k',
      makingPercent: undefined,
    });

    const retail22 = parseTelegramCommand('/calc 20g 22k 12%');
    expect(retail22).toMatchObject({
      type: 'calc',
      grams: 20,
      metal: 'gold_22k',
      makingPercent: 12,
    });

    const tola24 = parseTelegramCommand('/calc 1 tola 24k');
    expect(tola24?.type).toBe('calc');
    if (tola24?.type === 'calc') {
      expect(tola24.grams).toBeCloseTo(11.6638, 3);
      expect(tola24.metal).toBe('gold_24k');
    }

    const kgSilver = parseTelegramCommand('/calc 2kg silver 8%');
    expect(kgSilver).toMatchObject({
      type: 'calc',
      grams: 2000,
      metal: 'silver',
      makingPercent: 8,
    });
  });

  it('parses /alert commands with ₹ symbols, commas, and optional labels', () => {
    const parsed = parseTelegramCommand('/alert 24k below ₹1,10,000 wedding dip');
    expect(parsed).toEqual({
      type: 'alert_create',
      metal: 'gold_24k',
      condition: 'below',
      targetPrice: 110000,
      label: 'wedding dip',
    });

    const bad = parseTelegramCommand('/alert 24k sideways 100000');
    expect(bad?.type).toBe('alert_invalid');
  });

  it('executes /gold and /calc with retail GST breakdown accurately', async () => {
    const deps: CommandExecutorDeps = {
      getOverview: vi.fn().mockResolvedValue(MOCK_OVERVIEW),
      getNews: vi.fn().mockResolvedValue([]),
      listAlerts: vi.fn().mockResolvedValue([]),
      createAlert: vi.fn(),
      deleteAlert: vi.fn(),
    };

    const goldReply = await executeTelegramCommand({ type: 'gold' }, '12345', deps);
    expect(goldReply).toContain('₹1,13,392');
    expect(goldReply).toContain('₹1,03,943');

    const calcParsed = parseTelegramCommand('/calc 10g 22k 10%');
    expect(calcParsed).not.toBeNull();
    const calcReply = await executeTelegramCommand(calcParsed!, '12345', deps);
    expect(calcReply).toContain('India Retail Bill');
    expect(calcReply).toContain('Making Charges (10%)');
    expect(calcReply).toContain('Indian GST (3%)');
  });

  it('formats daily Telegram broadcast with full un-truncated headlines and sanitized Markdown', () => {
    const svc = new TelegramNotificationService();
    const body = svc.formatMessageBody(MOCK_OVERVIEW, [
      {
        id: '1',
        title: 'Gold *jumps* on global safe-haven demand as Indian wedding season peaks',
        link: 'https://example.com/1',
        source: 'Reuters',
        publishedAt: '2026-12-09T01:00:00Z',
        category: 'gold',
      },
      {
        id: '2',
        title: 'Truncated headline that ends with...',
        link: 'https://example.com/2',
        source: 'OtherWire',
        publishedAt: '2026-12-09T01:05:00Z',
        category: 'gold',
      },
      {
        id: '3',
        title: 'Silver rallies sharply on industrial solar demand across Asia',
        link: 'https://example.com/3',
        source: 'Livemint',
        publishedAt: '2026-12-09T00:50:00Z',
        category: 'silver',
      },
    ]);

    expect(body).toContain('₹1,13,392');
    expect(body).toContain('₹1,38,306');
    // Prefers complete non-truncated headlines over truncated ones
    expect(body).toContain('Gold jumps on global safe-haven demand as Indian wedding season peaks');
    expect(body).toContain('Silver rallies sharply on industrial solar demand across Asia');
    expect(body).not.toContain('Truncated headline that ends with...');
  });
});
