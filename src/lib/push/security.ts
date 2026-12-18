import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { WebPushSubscriptionInput } from './types';

const BASE64URL_RE = /^[A-Za-z0-9\-_]+=*$/;
const BLOCKED_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]']);

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => isNaN(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

export function validatePushEndpoint(endpoint: unknown): {
  valid: boolean;
  value?: string;
  error?: string;
} {
  if (typeof endpoint !== 'string') {
    return { valid: false, error: 'Subscription endpoint must be a string.' };
  }

  const trimmed = endpoint.trim();
  if (!trimmed || trimmed.length > 2048) {
    return { valid: false, error: 'Subscription endpoint is missing or exceeds maximum length.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Subscription endpoint is not a valid URL.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Subscription endpoint must use HTTPS.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTS.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    isPrivateIpv4(host)
  ) {
    return { valid: false, error: 'Subscription endpoint host is not permitted.' };
  }

  return { valid: true, value: trimmed };
}

export function validatePushSubscriptionInput(body: unknown): {
  valid: boolean;
  data?: WebPushSubscriptionInput;
  error?: string;
} {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }

  const record = body as Record<string, unknown>;
  const sub =
    record.subscription && typeof record.subscription === 'object'
      ? (record.subscription as Record<string, unknown>)
      : record;

  const epCheck = validatePushEndpoint(sub.endpoint);
  if (!epCheck.valid || !epCheck.value) {
    return { valid: false, error: epCheck.error };
  }

  const keys = sub.keys as Record<string, unknown> | undefined;
  if (!keys || typeof keys !== 'object') {
    return { valid: false, error: 'Subscription keys (p256dh and auth) are required.' };
  }

  const p256dh = typeof keys.p256dh === 'string' ? keys.p256dh.trim() : '';
  const auth = typeof keys.auth === 'string' ? keys.auth.trim() : '';

  if (p256dh.length < 40 || p256dh.length > 200 || !BASE64URL_RE.test(p256dh)) {
    return { valid: false, error: 'Invalid p256dh encryption key.' };
  }

  if (auth.length < 12 || auth.length > 64 || !BASE64URL_RE.test(auth)) {
    return { valid: false, error: 'Invalid auth encryption key.' };
  }

  const cleanOptionalString = (val: unknown, maxLen: number): string | null => {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    return trimmed ? trimmed.slice(0, maxLen) : null;
  };

  return {
    valid: true,
    data: {
      endpoint: epCheck.value,
      keys: { p256dh, auth },
      userId: cleanOptionalString(record.userId, 128),
      deviceId: cleanOptionalString(record.deviceId, 128),
      deviceLabel: cleanOptionalString(record.deviceLabel, 100),
      userAgent: cleanOptionalString(record.userAgent, 300),
      dailyDigestEnabled:
        typeof record.dailyDigestEnabled === 'boolean' ? record.dailyDigestEnabled : true,
      breakingNewsEnabled:
        typeof record.breakingNewsEnabled === 'boolean' ? record.breakingNewsEnabled : true,
    },
  };
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

export function checkRateLimit(
  key: string,
  maxRequests = 20,
  windowMs = 60_000
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const bucket = rateBuckets.get(key);

  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * Verifies same-origin for browser-initiated state-changing requests.
 * Allows requests without an Origin header (e.g., curl / server calls) only when valid host matches or in dev.
 */
export function verifySameOriginRequest(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;

  try {
    const originUrl = new URL(origin);
    const requestHost = request.headers.get('host')?.toLowerCase();
    if (requestHost && originUrl.host.toLowerCase() === requestHost) {
      return true;
    }

    const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
    if (configuredAppUrl) {
      const appUrl = new URL(configuredAppUrl);
      if (originUrl.origin.toLowerCase() === appUrl.origin.toLowerCase()) {
        return true;
      }
    }

    if (
      process.env.NODE_ENV !== 'production' &&
      (originUrl.hostname === 'localhost' || originUrl.hostname === '127.0.0.1')
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function verifyCronSecret(request: NextRequest): {
  configured: boolean;
  authorized: boolean;
} {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret || cronSecret.includes('your-random-cron-secret')) {
    return { configured: false, authorized: false };
  }

  const authHeader = request.headers.get('authorization')?.trim() || '';
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : '';
  const querySecret = request.nextUrl.searchParams.get('secret')?.trim() || '';
  const candidate = bearerToken || querySecret;

  if (!candidate) {
    return { configured: true, authorized: false };
  }

  const expectedBuf = Buffer.from(cronSecret, 'utf8');
  const candidateBuf = Buffer.from(candidate, 'utf8');
  if (expectedBuf.length !== candidateBuf.length) {
    return { configured: true, authorized: false };
  }

  return {
    configured: true,
    authorized: crypto.timingSafeEqual(expectedBuf, candidateBuf),
  };
}
