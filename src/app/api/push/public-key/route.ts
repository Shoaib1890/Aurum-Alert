import { NextResponse } from 'next/server';
import { getVapidPublicKey, webPushService } from '@/lib/push/service';
import { pushRepository } from '@/lib/push/repository';

export const dynamic = 'force-dynamic';

/**
 * GET /api/push/public-key
 * Exposes ONLY the public VAPID key (never VAPID_PRIVATE_KEY) so the browser
 * can subscribe via PushManager.subscribe({ applicationServerKey }).
 */
export async function GET() {
  const publicKey = getVapidPublicKey();
  const configured = webPushService.isConfigured();

  return NextResponse.json({
    success: true,
    configured,
    publicKey: configured ? publicKey : null,
    storageMode: pushRepository.getStorageMode(),
  });
}
