import { NextRequest, NextResponse } from 'next/server';
import { pushRepository } from '@/lib/push/repository';
import {
  checkRateLimit,
  getClientIp,
  validatePushEndpoint,
  validatePushSubscriptionInput,
  verifySameOriginRequest,
} from '@/lib/push/security';
import { webPushService } from '@/lib/push/service';

export const dynamic = 'force-dynamic';

/**
 * GET /api/push/subscribe?endpoint=<url>
 * Checks registration status and preferences for a specific browser endpoint.
 */
export async function GET(request: NextRequest) {
  const endpointParam = request.nextUrl.searchParams.get('endpoint');
  const epCheck = validatePushEndpoint(endpointParam);

  if (!epCheck.valid || !epCheck.value) {
    return NextResponse.json(
      { success: false, subscribed: false, error: epCheck.error },
      { status: 400 }
    );
  }

  try {
    const existing = await pushRepository.getSubscriptionByEndpoint(epCheck.value);
    if (!existing || !existing.isActive) {
      return NextResponse.json({
        success: true,
        subscribed: false,
        storageMode: pushRepository.getStorageMode(),
      });
    }

    return NextResponse.json({
      success: true,
      subscribed: true,
      subscription: {
        id: existing.id,
        dailyDigestEnabled: existing.dailyDigestEnabled,
        breakingNewsEnabled: existing.breakingNewsEnabled,
        createdAt: existing.createdAt,
        updatedAt: existing.updatedAt,
      },
      storageMode: pushRepository.getStorageMode(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to inspect subscription';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

/**
 * POST /api/push/subscribe
 * Validates and persists a browser Web Push subscription (multi-device safe).
 */
export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { success: false, error: 'Cross-origin subscription requests are not allowed.' },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(`push:subscribe:${getClientIp(request)}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many subscription requests. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  if (!webPushService.isConfigured()) {
    return NextResponse.json(
      {
        success: false,
        error: 'Web Push VAPID keys are not configured on the server yet.',
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const validation = validatePushSubscriptionInput(body);
    if (!validation.valid || !validation.data) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    const userAgent =
      validation.data.userAgent ||
      request.headers.get('user-agent')?.slice(0, 300) ||
      null;

    const saved = await pushRepository.upsertSubscription({
      ...validation.data,
      userAgent,
    });

    return NextResponse.json(
      {
        success: true,
        subscribed: true,
        subscription: {
          id: saved.id,
          dailyDigestEnabled: saved.dailyDigestEnabled,
          breakingNewsEnabled: saved.breakingNewsEnabled,
          createdAt: saved.createdAt,
          updatedAt: saved.updatedAt,
        },
        storageMode: pushRepository.getStorageMode(),
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to save push subscription';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

/**
 * PATCH /api/push/subscribe
 * Updates Daily Digest / Breaking News preferences for an existing subscription.
 */
export async function PATCH(request: NextRequest) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { success: false, error: 'Cross-origin requests are not allowed.' },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(`push:prefs:${getClientIp(request)}`, 30, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many preference updates.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const epCheck = validatePushEndpoint(body.endpoint);
    if (!epCheck.valid || !epCheck.value) {
      return NextResponse.json(
        { success: false, error: epCheck.error },
        { status: 400 }
      );
    }

    const updated = await pushRepository.updateSubscriptionPreferences(epCheck.value, {
      ...(typeof body.dailyDigestEnabled === 'boolean'
        ? { dailyDigestEnabled: body.dailyDigestEnabled }
        : {}),
      ...(typeof body.breakingNewsEnabled === 'boolean'
        ? { breakingNewsEnabled: body.breakingNewsEnabled }
        : {}),
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'Subscription not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      subscription: {
        id: updated.id,
        dailyDigestEnabled: updated.dailyDigestEnabled,
        breakingNewsEnabled: updated.breakingNewsEnabled,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update preferences';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
