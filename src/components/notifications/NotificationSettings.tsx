import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { ManualTriggerButton } from './ManualTriggerButton';
import { NotificationScheduleConfig } from '@/types/bullion';

interface NotificationSettingsProps {
  config: NotificationScheduleConfig;
}

export function NotificationSettings({ config: _config }: NotificationSettingsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
      {/* Left 6 Columns: Open Architectural Spec Ledger (Zero Box!) */}
      <div className="lg:col-span-6 space-y-6">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-jade-700 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-jade-500 animate-pulse" />
            <span>05 / Automated Broadcast Desk</span>
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-bold text-pine-950 tracking-tight mt-1.5">
            Exact 07:00 AM IST Telegram Alerts
          </h3>
          <p className="text-sm text-pine-600 mt-2 leading-relaxed">
            Every morning at 07:00:00 AM IST sharp, AurumAlert broadcasts verified Gold &amp; Silver spot rates simultaneously to both your personal Telegram DM and your members group.
          </p>
        </div>

        {/* Clean Hairline Key-Value Spec Rows (Replaces 3 Repetitive Boxes!) */}
        <div className="divide-y divide-pine-900/15 border-y border-pine-900/15 text-xs">
          <div className="py-3.5 flex items-center justify-between gap-4">
            <span className="font-mono uppercase tracking-wider text-pine-500">Schedule</span>
            <span className="font-mono font-semibold text-pine-950">
              07:00:00 AM IST · Asia/Kolkata
            </span>
          </div>
          <div className="py-3.5 flex items-center justify-between gap-4">
            <span className="font-mono uppercase tracking-wider text-pine-500">Recipients</span>
            <span className="font-semibold text-pine-950">
              Personal DM + Telegram Group
            </span>
          </div>
          <div className="py-3.5 flex items-center justify-between gap-4">
            <span className="font-mono uppercase tracking-wider text-pine-500">Cloud Trigger</span>
            <span className="font-mono text-pine-900">
              cron-job.org → /api/notifications/dispatch
            </span>
          </div>
          <div className="py-3.5 flex items-center justify-between gap-4">
            <span className="font-mono uppercase tracking-wider text-pine-500">Security</span>
            <span className="font-mono text-jade-700 font-semibold">
              Bearer CRON_SECRET Authenticated
            </span>
          </div>
        </div>

        <div className="pt-1">
          <ManualTriggerButton />
        </div>
      </div>

      {/* Right 6 Columns: Single Floating Sculpted Telegram Message Preview */}
      <div className="lg:col-span-6">
        <div className="pine-panel rounded-[28px] p-6 sm:p-7 font-mono text-xs text-sage-100 relative overflow-hidden">
          <div className="absolute -top-14 -right-14 w-48 h-48 rounded-full bg-jade-400/15 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex items-center justify-between pb-3.5 mb-4 border-b border-sage-200/15 text-sage-300 text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold text-gold-200">
              <ShieldCheck className="w-4 h-4" />
              Telegram Broadcast Format
            </span>
            <span className="text-[10px] text-sage-400">07:00 AM IST</span>
          </div>

          <div className="relative z-10 space-y-1.5 text-sage-200 leading-relaxed">
            <p className="text-sage-50">Good Morning! ☀️</p>
            <p className="text-gold-200 font-bold">🔔 *AURUM ALERT – DAILY BULLION UPDATE*</p>
            <p className="text-sage-300/80">📅 Date: [Today&apos;s Date in IST]</p>
            <div className="pt-1.5">
              <p className="text-gold-200 font-semibold">🥇 *GOLD PRICES*</p>
              <p>• 24K Gold (10g): ₹[Price]</p>
              <p>• 22K Gold (10g): ₹[Price]</p>
            </div>
            <div className="pt-1.5">
              <p className="text-sage-50 font-semibold">🥈 *SILVER PRICES*</p>
              <p>• Silver (1kg): ₹[Price]</p>
            </div>
            <div className="pt-1.5">
              <p className="text-emerald-300 font-semibold">📊 *DAILY MARKET MOVEMENT*</p>
              <p>• Gold: [₹ Delta] ([% Change])</p>
              <p>• Silver: [₹ Delta] ([% Change])</p>
            </div>
            <div className="pt-2.5 text-sage-300/75 text-[11px] border-t border-sage-200/15">
              <p>📌 Source: GoldAPI.io</p>
              <p>International Spot Prices converted to INR.</p>
              <p>These are not official IBJA domestic retail rates.</p>
            </div>
            <p className="text-sage-50 pt-1">Have a great day!</p>
          </div>
        </div>
      </div>
    </div>
  );
}
