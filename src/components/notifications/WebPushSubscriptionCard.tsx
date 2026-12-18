'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Send,
  Smartphone,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import {
  BrowserPushSupport,
  detectDeviceLabel,
  getBrowserPushSupport,
  getOrCreateDeviceId,
  registerPushServiceWorker,
  urlBase64ToUint8Array,
} from '@/lib/push/client';

interface WebPushSubscriptionCardProps {
  compact?: boolean;
  userId?: string | null;
}

type PushUiStatus =
  | 'loading'
  | 'unsupported'
  | 'unconfigured'
  | 'denied'
  | 'unsubscribed'
  | 'subscribed';

export function WebPushSubscriptionCard({
  compact = false,
  userId = null,
}: WebPushSubscriptionCardProps) {
  const [status, setStatus] = useState<PushUiStatus>('loading');
  const [support, setSupport] = useState<BrowserPushSupport>({
    supported: true,
    isSecureContext: true,
    isIosNonStandalone: false,
  });
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [dailyDigestEnabled, setDailyDigestEnabled] = useState<boolean>(true);
  const [breakingNewsEnabled, setBreakingNewsEnabled] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<
    'subscribe' | 'unsubscribe' | 'test' | 'prefs' | null
  >(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });

  const syncSubscriptionState = useCallback(async () => {
    const browserSupport = getBrowserPushSupport();
    setSupport(browserSupport);

    if (!browserSupport.supported) {
      setStatus('unsupported');
      return;
    }

    if (Notification.permission === 'denied') {
      setStatus('denied');
      return;
    }

    try {
      const keyRes = await fetch('/api/push/public-key', { cache: 'no-store' });
      const keyJson = (await keyRes.json()) as {
        configured?: boolean;
        publicKey?: string | null;
      };

      if (!keyJson.configured || !keyJson.publicKey) {
        setStatus('unconfigured');
        return;
      }

      setPublicKey(keyJson.publicKey);

      const registration = await registerPushServiceWorker();
      const existingSub = await registration.pushManager.getSubscription();

      if (!existingSub) {
        setEndpoint(null);
        setStatus('unsubscribed');
        return;
      }

      setEndpoint(existingSub.endpoint);

      // Verify server persistence & load stored preferences
      const checkRes = await fetch(
        `/api/push/subscribe?endpoint=${encodeURIComponent(existingSub.endpoint)}`,
        { cache: 'no-store' }
      );
      if (checkRes.ok) {
        const checkJson = (await checkRes.json()) as {
          subscribed?: boolean;
          subscription?: {
            dailyDigestEnabled?: boolean;
            breakingNewsEnabled?: boolean;
          };
        };

        if (checkJson.subscribed && checkJson.subscription) {
          setDailyDigestEnabled(checkJson.subscription.dailyDigestEnabled ?? true);
          setBreakingNewsEnabled(checkJson.subscription.breakingNewsEnabled ?? true);
          setStatus('subscribed');
          return;
        }
      }

      // Browser holds a subscription that the server doesn't have yet — re-sync silently (no permission prompt!)
      const resync = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: existingSub.toJSON(),
          userId,
          deviceId: getOrCreateDeviceId(),
          deviceLabel: detectDeviceLabel(),
          dailyDigestEnabled: true,
          breakingNewsEnabled: true,
        }),
      });

      if (resync.ok) {
        setStatus('subscribed');
      } else {
        setStatus('unsubscribed');
      }
    } catch (err) {
      console.error('[WebPush] Failed to initialize state:', err);
      setStatus('unsubscribed');
    }
  }, [userId]);

  useEffect(() => {
    syncSubscriptionState();
  }, [syncSubscriptionState]);

  /**
   * Explicitly triggered ONLY when the user clicks "Enable Daily News Notifications".
   */
  const handleEnable = async () => {
    if (!publicKey || busyAction) return;
    setBusyAction('subscribe');
    setFeedback({ type: null, message: '' });

    try {
      // Request browser notification permission strictly after explicit user click
      const permission = await Notification.requestPermission();
      if (permission === 'denied') {
        setStatus('denied');
        return;
      }
      if (permission !== 'granted') {
        setFeedback({
          type: 'error',
          message: 'Notification permission was dismissed. You can enable it anytime.',
        });
        return;
      }

      const registration = await registerPushServiceWorker();
      let sub = await registration.pushManager.getSubscription();
      if (!sub) {
        sub = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: sub.toJSON(),
          userId,
          deviceId: getOrCreateDeviceId(),
          deviceLabel: detectDeviceLabel(),
          dailyDigestEnabled: true,
          breakingNewsEnabled: true,
        }),
      });

      const data = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not save subscription on server.');
      }

      setEndpoint(sub.endpoint);
      setDailyDigestEnabled(true);
      setBreakingNewsEnabled(true);
      setStatus('subscribed');
      setFeedback({
        type: 'success',
        message: 'Daily 7:00 AM IST news digests & breaking alerts enabled on this device.',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to enable push notifications.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisable = async () => {
    if (busyAction) return;
    setBusyAction('unsubscribe');
    setFeedback({ type: null, message: '' });

    try {
      const registration = await navigator.serviceWorker.getRegistration('/');
      const sub = await registration?.pushManager.getSubscription();
      const targetEndpoint = sub?.endpoint || endpoint;

      if (sub) {
        await sub.unsubscribe();
      }

      if (targetEndpoint) {
        await fetch('/api/push/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: targetEndpoint }),
        });
      }

      setEndpoint(null);
      setStatus('unsubscribed');
      setFeedback({
        type: 'success',
        message: 'Browser push notifications disabled on this device.',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to disable notifications.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setBusyAction(null);
    }
  };

  const handleTogglePreference = async (
    field: 'dailyDigestEnabled' | 'breakingNewsEnabled',
    nextValue: boolean
  ) => {
    if (!endpoint || busyAction) return;
    setBusyAction('prefs');
    setFeedback({ type: null, message: '' });

    const prevDaily = dailyDigestEnabled;
    const prevBreaking = breakingNewsEnabled;

    if (field === 'dailyDigestEnabled') setDailyDigestEnabled(nextValue);
    if (field === 'breakingNewsEnabled') setBreakingNewsEnabled(nextValue);

    try {
      const res = await fetch('/api/push/subscribe', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint,
          [field]: nextValue,
        }),
      });
      if (!res.ok) {
        throw new Error('Could not update notification preferences.');
      }
    } catch (err: unknown) {
      setDailyDigestEnabled(prevDaily);
      setBreakingNewsEnabled(prevBreaking);
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Preference update failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendTestPush = async () => {
    if (!endpoint || busyAction) return;
    setBusyAction('test');
    setFeedback({ type: null, message: '' });

    try {
      const res = await fetch('/api/push/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to deliver test notification.');
      }

      setFeedback({
        type: 'success',
        message: 'Test push sent! Check your browser or Android notification tray.',
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Test push failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  // =========================================================================
  // COMPACT BANNER (Shown unobtrusively inside the Newsroom)
  // =========================================================================
  if (compact) {
    if (status === 'loading') {
      return (
        <div className="rounded-2xl bg-sage-50/70 border border-sage-300/70 px-4 py-3 flex items-center gap-2.5 text-xs text-pine-600">
          <Loader2 className="w-4 h-4 animate-spin text-jade-600" />
          <span>Checking browser push notification status…</span>
        </div>
      );
    }

    if (status === 'unsupported') {
      return (
        <div className="rounded-2xl bg-sage-50/75 border border-sage-300/80 px-4 py-3 flex items-start gap-3 text-xs text-pine-700">
          <Smartphone className="w-4 h-4 text-pine-500 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-pine-950">
              {support.isIosNonStandalone
                ? 'Install app for iOS Push Notifications'
                : 'Browser Push Unavailable'}
            </span>
            <p className="text-pine-600 mt-0.5">{support.reason}</p>
          </div>
        </div>
      );
    }

    if (status === 'unconfigured') {
      return (
        <div className="rounded-2xl bg-sage-50/75 border border-sage-300/80 px-4 py-3 flex items-center gap-2.5 text-xs text-pine-700">
          <Bell className="w-4 h-4 text-pine-500 shrink-0" />
          <span>
            Web Push keys are not configured yet on the server (set{' '}
            <code className="font-mono text-[11px]">NEXT_PUBLIC_VAPID_PUBLIC_KEY</code> &amp;{' '}
            <code className="font-mono text-[11px]">VAPID_PRIVATE_KEY</code>).
          </span>
        </div>
      );
    }

    if (status === 'denied') {
      return (
        <div className="rounded-2xl bg-amber-50/90 border border-amber-300/80 px-4 py-3 flex items-start gap-3 text-xs text-amber-950">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Notifications Blocked in Browser</span>
            <p className="text-amber-900/90 mt-0.5">
              Click the lock/site-info icon in your address bar, allow Notifications for this site, and refresh to enable the 7:00 AM IST news digest.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-2xl bg-sage-50/85 border border-sage-300/80 px-4 py-3.5 shadow-xs space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                status === 'subscribed'
                  ? 'bg-jade-500/15 text-jade-700 border border-jade-500/25'
                  : 'bg-pine-900 text-gold-200'
              }`}
            >
              {status === 'subscribed' ? (
                <BellRing className="w-4 h-4" />
              ) : (
                <Bell className="w-4 h-4" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-sm font-bold text-pine-950">
                  {status === 'subscribed'
                    ? 'Daily News Notifications Enabled'
                    : 'Volta Daily News Alerts'}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-jade-50 border border-sage-300 text-jade-700 font-semibold">
                  07:00 AM + Live Drops
                </span>
              </div>
              <p className="text-xs text-pine-600 mt-0.5">
                {status === 'subscribed'
                  ? 'Top 2 individual stories at 7:00 AM IST plus fresh single-story updates throughout the day.'
                  : 'Get top 2 individual news cards at 7:00 AM IST & periodic single-story drops on Android or desktop.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {status === 'subscribed' ? (
              <>
                <button
                  type="button"
                  onClick={handleSendTestPush}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-pine-900 hover:bg-pine-800 text-sage-50 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                >
                  {busyAction === 'test' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5 text-gold-200" />
                  )}
                  <span>Test Push</span>
                </button>
                <button
                  type="button"
                  onClick={handleDisable}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sage-200/80 hover:bg-rose-100 text-pine-800 hover:text-rose-900 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                >
                  <BellOff className="w-3.5 h-3.5" />
                  <span>Disable</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleEnable}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-pine-900 hover:bg-pine-800 text-sage-50 text-xs font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'subscribe' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-gold-200" />
                ) : (
                  <Bell className="w-3.5 h-3.5 text-gold-200" />
                )}
                <span>Enable Daily News Notifications</span>
              </button>
            )}
          </div>
        </div>

        {feedback.type && (
          <div
            className={`flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl border ${
              feedback.type === 'success'
                ? 'bg-jade-50 text-jade-700 border-sage-300'
                : 'bg-rose-50 text-rose-900 border-rose-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // FULL MANAGEMENT CARD (Shown in Notifications Desk)
  // =========================================================================
  return (
    <section className="sage-card rounded-3xl p-6 sm:p-7 space-y-5">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-jade-50 border border-sage-300 text-jade-700 text-[11px] font-mono font-semibold">
            <Sparkles className="w-3 h-3" />
            <span>Web Push • Zero-Cost Browser Alerts</span>
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-bold text-pine-950 tracking-tight">
            Volta Daily News &amp; Breaking Push Notifications
          </h3>
          <p className="text-xs sm:text-sm text-pine-600 max-w-2xl leading-relaxed">
            Receive the Top 2 summarized stories directly on your Android phone or desktop every morning at{' '}
            <strong className="text-pine-900">07:00 AM IST</strong>, plus filtered breaking-news alerts — even when the website tab is closed.
          </p>
        </div>

        {/* Live Status Pill */}
        <div className="shrink-0">
          {status === 'subscribed' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-600/25 text-jade-800 text-xs font-mono font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Active on this device
            </span>
          )}
          {status === 'unsubscribed' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sage-200/80 border border-sage-300 text-pine-700 text-xs font-mono font-semibold">
              Not subscribed
            </span>
          )}
          {status === 'denied' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-mono font-semibold">
              Permission denied
            </span>
          )}
          {status === 'unsupported' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sage-200/70 border border-sage-300 text-pine-600 text-xs font-mono font-semibold">
              Unsupported browser
            </span>
          )}
        </div>
      </div>

      {status === 'loading' && (
        <div className="flex items-center gap-2 text-xs text-pine-600 py-2">
          <Loader2 className="w-4 h-4 animate-spin text-jade-600" />
          <span>Checking service worker &amp; subscription state…</span>
        </div>
      )}

      {status === 'unsupported' && (
        <div className="rounded-2xl bg-sage-100/80 border border-sage-300 p-4 flex items-start gap-3 text-xs text-pine-700">
          <Smartphone className="w-4 h-4 text-pine-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-pine-950">
              {support.isIosNonStandalone
                ? 'iOS Requires Home Screen Installation'
                : 'Push Notifications Not Supported Here'}
            </div>
            <p>{support.reason}</p>
          </div>
        </div>
      )}

      {status === 'unconfigured' && (
        <div className="rounded-2xl bg-sage-100/80 border border-sage-300 p-4 text-xs text-pine-700">
          Server VAPID keys are not configured yet. Generate them with{' '}
          <code className="font-mono bg-sage-200/80 px-1.5 py-0.5 rounded">
            npx web-push generate-vapid-keys
          </code>{' '}
          and set <code className="font-mono">NEXT_PUBLIC_VAPID_PUBLIC_KEY</code> and{' '}
          <code className="font-mono">VAPID_PRIVATE_KEY</code> in your environment.
        </div>
      )}

      {status === 'denied' && (
        <div className="rounded-2xl bg-amber-50/90 border border-amber-300/80 p-4 flex items-start gap-3 text-xs text-amber-950">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold">Browser Notification Permission Is Blocked</div>
            <p className="leading-relaxed">
              We won&apos;t prompt you again automatically. To re-enable notifications, open your browser&apos;s site settings (lock icon near the URL bar), set <strong>Notifications</strong> to <strong>Allow</strong>, and reload this page.
            </p>
          </div>
        </div>
      )}

      {status === 'unsubscribed' && (
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleEnable}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-pine-900 hover:bg-pine-800 text-sage-50 text-xs font-semibold shadow-md shadow-pine-950/15 transition-all cursor-pointer disabled:opacity-50"
          >
            {busyAction === 'subscribe' ? (
              <Loader2 className="w-4 h-4 animate-spin text-gold-200" />
            ) : (
              <Bell className="w-4 h-4 text-gold-200" />
            )}
            <span>Enable Daily News Notifications</span>
          </button>
          <span className="text-[11px] font-mono text-pine-500">
            Opt-in only • Unsubscribe anytime in 1 click
          </span>
        </div>
      )}

      {status === 'subscribed' && (
        <div className="space-y-4">
          {/* Channel Preference Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between gap-3 rounded-2xl bg-sage-100/80 border border-sage-300/80 px-4 py-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-pine-950">
                  Morning Brief (07:00 AM IST)
                </div>
                <div className="text-[11px] text-pine-600">
                  Top 2 stories sent individually, one after another
                </div>
              </div>
              <input
                type="checkbox"
                checked={dailyDigestEnabled}
                disabled={busyAction !== null}
                onChange={(e) =>
                  handleTogglePreference('dailyDigestEnabled', e.target.checked)
                }
                className="w-4 h-4 accent-jade-600 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-2xl bg-sage-100/80 border border-sage-300/80 px-4 py-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-pine-950">
                  Periodic News Drops &amp; Breaking
                </div>
                <div className="text-[11px] text-pine-600">
                  Single-story updates from time to time (8 AM–10 PM IST)
                </div>
              </div>
              <input
                type="checkbox"
                checked={breakingNewsEnabled}
                disabled={busyAction !== null}
                onChange={(e) =>
                  handleTogglePreference('breakingNewsEnabled', e.target.checked)
                }
                className="w-4 h-4 accent-jade-600 cursor-pointer"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSendTestPush}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-pine-900 hover:bg-pine-800 text-sage-50 text-xs font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'test' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-gold-200" />
              ) : (
                <Send className="w-3.5 h-3.5 text-gold-200" />
              )}
              <span>Send Test Push to This Device</span>
            </button>

            <button
              type="button"
              onClick={handleDisable}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-sage-200/80 hover:bg-rose-100 text-pine-800 hover:text-rose-900 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'unsubscribe' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <BellOff className="w-3.5 h-3.5" />
              )}
              <span>Disable Notifications</span>
            </button>
          </div>
        </div>
      )}

      {feedback.type && (
        <div
          className={`flex items-start gap-2 text-xs px-3.5 py-2.5 rounded-xl border ${
            feedback.type === 'success'
              ? 'bg-jade-50 text-jade-700 border-sage-300'
              : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}
    </section>
  );
}
