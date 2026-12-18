/* eslint-disable no-restricted-globals */
// Volta News / Aurum Alert — Web Push Service Worker

const DEFAULT_ICON = '/icons/icon-192.png';
const DEFAULT_BADGE = '/icons/badge-72.png';
const DEFAULT_URL = '/?view=news';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Volta Daily News',
    body: "Today's top market stories are ready.",
    icon: DEFAULT_ICON,
    badge: DEFAULT_BADGE,
    tag: 'volta-news-default',
    timestamp: Date.now(),
    renotify: true,
    requireInteraction: false,
    data: {
      url: DEFAULT_URL,
      notificationType: 'daily_digest',
      articleIds: [],
      sentAt: new Date().toISOString(),
    },
    actions: [
      { action: 'open', title: 'Read Stories' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...parsed,
        data: {
          ...payload.data,
          ...(parsed.data || {}),
        },
      };
    } catch {
      const text = event.data.text();
      if (text) {
        payload.body = text;
      }
    }
  }

  const notificationOptions = {
    body: payload.body,
    icon: payload.icon || DEFAULT_ICON,
    badge: payload.badge || DEFAULT_BADGE,
    tag: payload.tag || 'volta-news',
    timestamp: payload.timestamp || Date.now(),
    renotify: Boolean(payload.renotify),
    requireInteraction: Boolean(payload.requireInteraction),
    vibrate: [150, 75, 150],
    data: payload.data,
    actions: Array.isArray(payload.actions) ? payload.actions : undefined,
  };

  event.waitUntil(
    self.registration.showNotification(payload.title || 'Volta Daily News', notificationOptions)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') {
    return;
  }

  const data = event.notification.data || {};
  const relativePath = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : DEFAULT_URL;
  const targetUrl = new URL(relativePath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            client.postMessage({
              type: 'VOLTA_PUSH_NAVIGATE',
              url: relativePath,
              articleIds: Array.isArray(data.articleIds) ? data.articleIds : [],
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keyRes = await fetch('/api/push/public-key', { cache: 'no-store' });
        if (!keyRes.ok) return;
        const { configured, publicKey } = await keyRes.json();
        if (!configured || !publicKey) return;

        const padding = '='.repeat((4 - (publicKey.length % 4)) % 4);
        const base64 = (publicKey + padding).replace(/-/g, '+').replace(/_/g, '/');
        const rawData = atob(base64);
        const applicationServerKey = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; i++) {
          applicationServerKey[i] = rawData.charCodeAt(i);
        }

        const nextSub = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });

        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription: nextSub.toJSON() }),
        });
      } catch {
        // Silent recovery failure; user can re-enable from the UI
      }
    })()
  );
});
