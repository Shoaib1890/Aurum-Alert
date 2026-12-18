import { NextRequest, NextResponse } from 'next/server';
import { pushRepository } from '@/lib/push/repository';
import {
  checkRateLimit,
  getClientIp,
  validatePushEndpoint,
  verifySameOriginRequest,
} from '@/lib/push/security';

export const dynamic = 'force-dynamic';

async function handleUnsubscribe(request: NextRequest) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { success: false, error: 'Cross-origin unsubscribe requests are not allowed.' },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(`push:unsubscribe:${getClientIp(request)}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    let endpoint: unknown = request.nextUrl.searchParams.get('endpoint');
    if (!endpoint) {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      endpoint = body.endpoint;
    }

    const epCheck = validatePushEndpoint(endpoint);
    if (!epCheck.valid || !epCheck.value) {
      return NextResponse.json(
        { success: false, error: epCheck.error },
        { status: 400 }
      );
    }

    const removed = await pushRepository.deleteSubscriptionByEndpoint(epCheck.value);
    return NextResponse.json({
      success: true,
      removed,
      storageMode: pushRepository.getStorageMode(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to remove push subscription';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return handleUnsubscribe(request);
}

export async function DELETE(request: NextRequest) {
  return handleUnsubscribe(request);
}
