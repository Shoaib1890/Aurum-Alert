import React from 'react';
import { Send, Clock, MessageSquare, ShieldCheck, GitBranch } from 'lucide-react';
import { ManualTriggerButton } from './ManualTriggerButton';
import { NotificationScheduleConfig } from '@/types/bullion';

interface NotificationSettingsProps {
  config: NotificationScheduleConfig;
}

export function NotificationSettings({ config: _config }: NotificationSettingsProps) {
  return (
    <div className="bento-card rounded-3xl p-6 sm:p-8 relative overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-glacier-200">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cobalt-600 to-navy-950 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Send className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-navy-950 tracking-tight">
                Automated Telegram Broadcast Desk
              </h3>
              <span className="text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-md bg-cobalt-50 border border-cobalt-200 text-cobalt-700">
                07:00 AM IST
              </span>
            </div>
            <p className="text-xs sm:text-sm text-navy-600 mt-0.5">
              Punctual daily dispatches to both your personal DM and Telegram group via authenticated cloud cron.
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start sm:self-auto text-xs px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Telegram Active
        </span>
      </div>

      <div className="py-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-glacier-50 border border-glacier-300/80">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-navy-500 mb-1.5">
              <Clock className="w-4 h-4 text-cobalt-600" />
              <span>Schedule Rule</span>
            </div>
            <div className="text-lg font-bold text-navy-950 font-mono">
              07:00 AM IST
            </div>
            <p className="text-[11px] text-navy-500 font-mono mt-0.5">
              Exact Daily • Asia/Kolkata Timezone
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-glacier-50 border border-glacier-300/80">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-navy-500 mb-1.5">
              <MessageSquare className="w-4 h-4 text-cobalt-600" />
              <span>Target Channels</span>
            </div>
            <div className="text-lg font-bold text-navy-950">
              DM + Group Broadcast
            </div>
            <p className="text-[11px] text-navy-500 font-mono mt-0.5">
              TELEGRAM_CHAT_ID &amp; GROUP_CHAT_ID
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-glacier-50 border border-glacier-300/80">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-navy-500 mb-1.5">
              <GitBranch className="w-4 h-4 text-emerald-600" />
              <span>Exact Cloud Cron</span>
            </div>
            <div className="text-base font-bold text-navy-950 font-mono">
              cron-job.org → Vercel API
            </div>
            <p className="text-[11px] text-navy-500 font-mono mt-0.5">
              Bearer CRON_SECRET Protected
            </p>
          </div>
        </div>

        {/* Midnight Navy Message Preview */}
        <div className="navy-panel rounded-2xl p-5 sm:p-6 font-mono text-xs text-glacier-100">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10 text-glacier-300/80 text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold text-cobalt-300">
              <ShieldCheck className="w-4 h-4" />
              Official Telegram Broadcast Template
            </span>
            <span className="text-[10px] text-navy-400">
              parse_mode: Markdown
            </span>
          </div>
          <div className="space-y-1.5 text-glacier-200 leading-relaxed">
            <p className="text-white">Good Morning! ☀️</p>
            <p className="text-gold-300 font-bold">🔔 *AURUM ALERT – DAILY BULLION UPDATE*</p>
            <p className="text-glacier-300/75">📅 Date: [Today&apos;s Date in IST]</p>
            <div className="pt-1.5">
              <p className="text-gold-200 font-semibold">🥇 *GOLD PRICES*</p>
              <p>• 24K Gold (10g): ₹[Price]</p>
              <p>• 22K Gold (10g): ₹[Price]</p>
            </div>
            <div className="pt-1.5">
              <p className="text-white font-semibold">🥈 *SILVER PRICES*</p>
              <p>• Silver (1kg): ₹[Price]</p>
            </div>
            <div className="pt-1.5">
              <p className="text-emerald-300 font-semibold">📊 *DAILY MARKET MOVEMENT*</p>
              <p>• Gold: [₹ Delta] ([% Change])</p>
              <p>• Silver: [₹ Delta] ([% Change])</p>
            </div>
            <div className="pt-2.5 text-glacier-300/70 text-[11px] border-t border-white/10">
              <p>📌 Source: GoldAPI.io</p>
              <p>International Spot Prices converted to INR.</p>
              <p>These are not official IBJA domestic retail rates.</p>
            </div>
            <p className="text-white pt-1">Have a great day!</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div>
            <h4 className="text-xs font-semibold text-navy-950 uppercase tracking-wider">
              Manual Test Broadcast
            </h4>
            <p className="text-xs text-navy-600 mt-0.5">
              Trigger a live test message right now to confirm delivery to your DM and configured Telegram group.
            </p>
          </div>

          <ManualTriggerButton />
        </div>
      </div>

      <div className="pt-4 border-t border-glacier-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-navy-500 font-mono">
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          Webhook: /api/notifications/dispatch (Bearer CRON_SECRET)
        </span>
        <span>
          Exact Daily Trigger: 07:00:00 AM IST (Asia/Kolkata)
        </span>
      </div>
    </div>
  );
}
