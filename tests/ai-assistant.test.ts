import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BullionOverview } from '@/types/bullion';
import { BullionNewsItem } from '@/lib/news/types';
import {
  detectNavigationAction,
  getConfiguredAiProvider,
  getConfiguredAiProviders,
  processAssistantQuery,
  resetAiProviderCircuitBreakers,
  runBuiltInGroundedAssistant,
} from '@/lib/ai/assistant';

const MOCK_OVERVIEW: BullionOverview = {
  hasData: true,
  lastSuccessfulSync: '2026-12-20T00:00:00.000Z',
  nextScheduledSync: '07:00 AM IST',
  marketStatus: 'open',
  providerName: 'COMEX Live',
  sourceNotice: 'Test overview',
  rates: {
    gold_24k: {
      metalType: 'gold_24k',
      metalName: '24K Gold',
      purity: '999.9',
      unit: '10g',
      price: 112000,
      previousClose: 111000,
      changeAmount: 1000,
      changePercentage: 0.9,
      currency: 'INR',
      tradingDate: '2026-12-20',
      isAvailable: true,
      source: 'Test',
    },
    gold_22k: {
      metalType: 'gold_22k',
      metalName: '22K Gold',
      purity: '916',
      unit: '10g',
      price: 102667,
      previousClose: 101750,
      changeAmount: 917,
      changePercentage: 0.9,
      currency: 'INR',
      tradingDate: '2026-12-20',
      isAvailable: true,
      source: 'Test',
    },
    silver: {
      metalType: 'silver',
      metalName: 'Silver 999',
      purity: '999',
      unit: '1kg',
      price: 135000,
      previousClose: 134000,
      changeAmount: 1000,
      changePercentage: 0.75,
      currency: 'INR',
      tradingDate: '2026-12-20',
      isAvailable: true,
      source: 'Test',
    },
  },
};

const MOCK_NEWS: BullionNewsItem[] = [
  {
    id: 'n1',
    title: 'Gold holds firm near record high ahead of central bank cues',
    link: 'https://news.example.com/1',
    source: 'Reuters',
    publishedAt: '2026-12-20T00:00:00.000Z',
    category: 'gold',
  },
  {
    id: 'n2',
    title: 'Silver rallies on strong solar manufacturing demand',
    link: 'https://news.example.com/2',
    source: 'Livemint',
    publishedAt: '2026-12-20T00:00:00.000Z',
    category: 'silver',
  },
];

describe('Volta Built-In AI Assistant', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetAiProviderCircuitBreakers();
    delete process.env.OLLAMA_BASE_URL;
    delete process.env.OLLAMA_MODEL;
    delete process.env.GROQ_API_KEY;
    delete process.env.NVIDIA_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('detects smart auto-navigation targets and metal switches across all app views', () => {
    expect(detectNavigationAction('Show me latest gold news')?.view).toBe('news');
    expect(detectNavigationAction('Inspect 3D silver bar')).toMatchObject({
      view: 'vault',
      metal: 'silver',
    });
    expect(detectNavigationAction('Open my vault holdings')?.view).toBe('portfolio');
    expect(detectNavigationAction('Turn on 7 AM push notifications')?.view).toBe('telegram');
    expect(detectNavigationAction('Open GST jewellery calculator')?.view).toBe('calculator');
  });

  it('computes exact India retail GST bills inline and forwards to Valuation Studio', async () => {
    const res = await processAssistantQuery({
      query: 'Calculate 10g 22k gold with 12% making',
      overview: MOCK_OVERVIEW,
      news: MOCK_NEWS,
    });

    expect(res.provider).toBe('built_in');
    expect(res.reply).toContain('GST (3%)');
    expect(res.reply).toContain('12%');
    expect(res.action?.view).toBe('calculator');
    expect(res.action?.metal).toBe('gold_22k');
  });

  it('answers live metal prices and live news headlines accurately without any external API key', () => {
    const silverRes = runBuiltInGroundedAssistant(
      'What is silver price today?',
      MOCK_OVERVIEW,
      MOCK_NEWS
    );
    expect(silverRes.reply).toContain('1,35,000');
    expect(silverRes.action).toMatchObject({ view: 'desk', metal: 'silver' });

    const newsRes = runBuiltInGroundedAssistant(
      'Show latest headlines',
      MOCK_OVERVIEW,
      MOCK_NEWS
    );
    expect(newsRes.reply).toContain('Gold holds firm');
    expect(newsRes.action?.view).toBe('news');
  });

  it('respects free provider priority (Ollama -> Groq -> Gemini -> built_in) and falls back cleanly on Ollama failure', async () => {
    expect(getConfiguredAiProvider()).toBe('built_in');

    process.env.GEMINI_API_KEY = 'demo-gemini-key';
    expect(getConfiguredAiProvider()).toBe('gemini');

    process.env.GROQ_API_KEY = 'demo-groq-key';
    expect(getConfiguredAiProvider()).toBe('groq');

    process.env.OLLAMA_BASE_URL = 'http://localhost:11434';
    expect(getConfiguredAiProvider()).toBe('ollama');

    // Mock successful Ollama JSON reply
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              reply: 'Opening your 3D silver ingot viewer right now.',
              navigateTo: 'vault',
              metal: 'silver',
              suggestions: ['Show silver news', '24K rate today'],
            }),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const ollamaRes = await processAssistantQuery({
      query: 'Take me to the 3D silver bar',
      overview: MOCK_OVERVIEW,
      news: MOCK_NEWS,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(ollamaRes.provider).toBe('ollama');
    expect(ollamaRes.action).toMatchObject({ view: 'vault', metal: 'silver' });

    // If external providers fail, seamlessly fall back to built-in grounded engine
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Ollama offline'));
    const fallbackRes = await processAssistantQuery({
      query: 'Show latest market news',
      overview: MOCK_OVERVIEW,
      news: MOCK_NEWS,
    });
    expect(fallbackRes.provider).toBe('built_in');
    expect(fallbackRes.action?.view).toBe('news');
  });

  it('automatically trips 30m circuit breaker on Groq 429 and fails over to NVIDIA Nemotron / OpenRouter', async () => {
    process.env.GROQ_API_KEY = 'demo-groq-key';
    process.env.NVIDIA_API_KEY = 'demo-nvidia-key';
    process.env.OPENROUTER_API_KEY = 'demo-openrouter-key';

    expect(getConfiguredAiProviders()).toEqual([
      'groq',
      'nvidia',
      'openrouter',
      'built_in',
    ]);

    const calledUrls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      calledUrls.push(url);

      if (url.includes('api.groq.com')) {
        return new Response('Rate limit exceeded', { status: 429 });
      }
      if (url.includes('integrate.api.nvidia.com')) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    reply: 'Lower interest rates reduce bond yields, lifting gold demand.',
                    navigateTo: null,
                    metal: null,
                    suggestions: ['Today 24K rate', 'Show news'],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not found', { status: 404 });
    });

    // Request 1: Groq returns 429 -> seamlessly fails over to NVIDIA Nemotron
    const first = await processAssistantQuery({
      query: 'Why does gold rise when interest rates drop?',
      overview: MOCK_OVERVIEW,
      news: MOCK_NEWS,
    });
    expect(first.provider).toBe('nvidia');
    expect(first.reply).toContain('bond yields');
    expect(calledUrls).toHaveLength(2);
    expect(calledUrls[0]).toContain('api.groq.com');
    expect(calledUrls[1]).toContain('integrate.api.nvidia.com');

    // Request 2: Groq circuit breaker is open -> skips Groq completely and goes straight to NVIDIA!
    calledUrls.length = 0;
    const second = await processAssistantQuery({
      query: 'How does inflation impact silver?',
      overview: MOCK_OVERVIEW,
      news: MOCK_NEWS,
    });
    expect(second.provider).toBe('nvidia');
    expect(calledUrls).toHaveLength(1);
    expect(calledUrls[0]).toContain('integrate.api.nvidia.com');
  });
});
