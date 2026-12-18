'use client';

const DEVICE_ID_STORAGE_KEY = 'volta_push_device_id_v1';

export interface BrowserPushSupport {
  supported: boolean;
  isSecureContext: boolean;
  isIosNonStandalone: boolean;
  reason?: string;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);

  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function getBrowserPushSupport(): BrowserPushSupport {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      supported: false,
      isSecureContext: false,
      isIosNonStandalone: false,
      reason: 'Browser environment required.',
    };
  }

  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  if (!window.isSecureContext) {
    return {
      supported: false,
      isSecureContext: false,
      isIosNonStandalone: false,
      reason: 'Web Push notifications require HTTPS (or localhost for local development).',
    };
  }

  if (isIos && !isStandalone) {
    return {
      supported: false,
      isSecureContext: true,
      isIosNonStandalone: true,
      reason:
        'On iOS Safari, tap Share → "Add to Home Screen" first, then open the installed app to enable notifications.',
    };
  }

  if (
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return {
      supported: false,
      isSecureContext: true,
      isIosNonStandalone: false,
      reason: 'Your current browser does not support Web Push notifications.',
    };
  }

  return {
    supported: true,
    isSecureContext: true,
    isIosNonStandalone: false,
  };
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing) return existing;
    const next =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, next);
    return next;
  } catch {
    return `dev_${Date.now()}`;
  }
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent || '';

  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
    ? 'iOS'
    : /Windows/i.test(ua)
    ? 'Windows'
    : /Mac OS X|Macintosh/i.test(ua)
    ? 'macOS'
    : /Linux/i.test(ua)
    ? 'Linux'
    : 'Device';

  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua) && !/Edg\//i.test(ua)
    ? 'Chrome'
    : /Firefox\//i.test(ua)
    ? 'Firefox'
    : /Safari\//i.test(ua) && !/Chrome\//i.test(ua)
    ? 'Safari'
    : 'Browser';

  return `${os} · ${browser}`;
}

export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration> {
  const registration = await navigator.serviceWorker.register('/sw.js', {
    scope: '/',
    updateViaCache: 'none',
  });

  // Trigger non-blocking update check so SW updates smoothly across deploys
  registration.update().catch(() => {
    // ignore background update errors
  });

  await navigator.serviceWorker.ready;
  return registration;
}
