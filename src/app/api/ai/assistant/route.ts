import { NextRequest, NextResponse } from 'next/server';
import { goldApiProvider } from '@/lib/bullion/providers/goldapi';
import { bullionNewsService } from '@/lib/news/service';
import {
  getConfiguredAiProvider,
  getConfiguredAiProviders,
  processAssistantQuery,
} from '@/lib/ai/assistant';
import { AssistantChatTurn } from '@/lib/ai/types';
import {
  checkRateLimit,
  getClientIp,
  verifySameOriginRequest,
} from '@/lib/push/security';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    success: true,
    configuredProvider: getConfiguredAiProvider(),
    activeFailoverChain: getConfiguredAiProviders(),
    supportedProviders: ['ollama', 'groq', 'nvidia', 'openrouter', 'gemini', 'built_in'],
  });
}

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { success: false, error: 'Cross-origin assistant requests are not allowed.' },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(`ai:assistant:${getClientIp(request)}`, 25, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests. Please wait a few seconds.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const rawQuery = typeof body.query === 'string' ? body.query.trim() : '';

    if (!rawQuery) {
      return NextResponse.json(
        { success: false, error: 'Please enter a question or command.' },
        { status: 400 }
      );
    }

    const history: AssistantChatTurn[] = Array.isArray(body.history)
      ? body.history
          .filter(
            (item): item is { role: 'user' | 'assistant'; content: string } =>
              Boolean(item) &&
              typeof item === 'object' &&
              ((item as Record<string, unknown>).role === 'user' ||
                (item as Record<string, unknown>).role === 'assistant') &&
              typeof (item as Record<string, unknown>).content === 'string'
          )
          .slice(-6)
          .map((item) => ({
            role: item.role,
            content: item.content.slice(0, 300),
          }))
      : [];

    const [overview, newsFeed] = await Promise.all([
      goldApiProvider.getBullionPrices(false),
      bullionNewsService.getLatestNews({ limit: 5 }).catch(() => ({ items: [] })),
    ]);

    const result = await processAssistantQuery({
      query: rawQuery.slice(0, 400),
      history,
      overview,
      news: newsFeed.items,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Assistant request failed';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
