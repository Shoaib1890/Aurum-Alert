import React from 'react';
import { Clock, Users, ShieldCheck, CheckCheck, Send } from 'lucide-react';
import { ManualTriggerButton } from './ManualTriggerButton';
import { NotificationScheduleConfig } from '@/types/bullion';

interface NotificationSettingsProps {
  config: NotificationScheduleConfig;
}

export function NotificationSettings({ config: _config }: NotificationSettingsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
      {/* Left 6 Columns: Crisp Startup Pitch + Floating Feature Capsules */}
      <div className="lg:col-span-6 space-y-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-jade-50 border border-sage-300 text-jade-700 text-[11px] font-mono font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-jade-500 animate-pulse" />
            <span>Automated Cloud Dispatch</span>
          </div>
          <h3 className="font-display text-3xl sm:text-4xl font-bold text-pine-950 tracking-tight mt-3 leading-tight">
            Punctual 07:00 AM IST Telegram Broadcasts.
          </h3>
          <p className="text-sm sm:text-base text-pine-600 mt-3 leading-relaxed">
            Zero local machine needed. Every morning at 07:00:00 AM IST sharp, our authenticated cloud trigger delivers live Gold &amp; Silver rates straight to both your personal DM and your members group.
          </p>
        </div>

        {/* Sleek Floating Capability Pills (Zero Boxy 3-Grid!) */}
        <div className="flex flex-wrap gap-2.5 pt-1">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-sage-50/85 border border-sage-300/80 text-xs font-medium text-pine-900 shadow-xs">
            <Clock className="w-3.5 h-3.5 text-jade-600" />
            <span>Exact 07:00:00 AM IST (cron-job.org)</span>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-sage-50/85 border border-sage-300/80 text-xs font-medium text-pine-900 shadow-xs">
            <Users className="w-3.5 h-3.5 text-jade-600" />
            <span>Personal DM + Group Fan-Out</span>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-sage-50/85 border border-sage-300/80 text-xs font-medium text-pine-900 shadow-xs">
            <ShieldCheck className="w-3.5 h-3.5 text-jade-600" />
            <span>Bearer CRON_SECRET Protected</span>
          </div>
        </div>

        <div className="pt-2">
          <ManualTriggerButton />
        </div>
      </div>

      {/* Right 6 Columns: Realistic Sculpted Telegram Phone Bezel Frame */}
      <div className="lg:col-span-6 flex justify-center lg:justify-end">
        <div className="w-full max-w-[440px] rounded-[40px] bg-pine-950 p-3 shadow-[0_36px_80px_-22px_rgba(12,26,21,0.58)] border-4 border-pine-800/80 relative">
          {/* Phone Inner Screen */}
          <div className="rounded-[30px] bg-gradient-to-b from-[#132821] via-[#0F201A] to-[#0B1713] overflow-hidden border border-sage-200/10">
            {/* Top Notch + Telegram Chat App Header */}
            <div className="pt-3 pb-3 px-5 bg-pine-900/90 border-b border-sage-200/10">
              <div className="w-20 h-1.5 rounded-full bg-pine-950/90 mx-auto mb-3" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gold-300 to-gold-500 flex items-center justify-center text-pine-950 font-display font-bold text-xs shadow-sm">
                    AA
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-sage-50 flex items-center gap-1.5">
                      <span>Aurum Alerts</span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-jade-500/25 text-emerald-300">
                        GROUP
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-sage-400">
                      @AurumAlert_shoaib_bot · active
                    </div>
                  </div>
                </div>
                <Send className="w-4 h-4 text-jade-400" />
              </div>
            </div>

            {/* Chat Message Canvas */}
            <div className="p-4 sm:p-5">
              <div className="text-center mb-3">
                <span className="px-3 py-0.5 rounded-full bg-sage-50/10 text-[10px] font-mono text-sage-300">
                  Today · 07:00 AM IST
                </span>
              </div>

              {/* Realistic Telegram Message Bubble */}
              <div className="rounded-2xl rounded-tl-sm bg-pine-850/95 border border-sage-200/15 p-4 font-mono text-[11px] text-sage-100 leading-relaxed shadow-md">
                <p className="text-sage-50">Good Morning! ☀️</p>
                <p className="text-gold-200 font-bold mt-1.5">
                  🔔 AURUM ALERT – DAILY BULLION UPDATE
                </p>
                <p className="text-sage-300/80 mt-1">📅 Date: Today (IST)</p>

                <div className="mt-2.5 space-y-0.5">
                  <p className="text-gold-200 font-semibold">🥇 GOLD PRICES</p>
                  <p>• 24K Gold (10g): ₹1,08,067</p>
                  <p>• 22K Gold (10g): ₹99,061</p>
                </div>

                <div className="mt-2 space-y-0.5">
                  <p className="text-sage-50 font-semibold">🥈 SILVER PRICES</p>
                  <p>• Silver (1kg): ₹1,29,365</p>
                </div>

                <div className="mt-2 space-y-0.5">
                  <p className="text-emerald-300 font-semibold">📊 DAILY MARKET MOVEMENT</p>
                  <p>• Gold: +₹402 (+0.37%)</p>
                  <p>• Silver: +₹1,829 (+1.43%)</p>
                </div>

                <div className="mt-2 space-y-0.5">
                  <p className="text-gold-200 font-semibold">📰 TOP BULLION NEWS</p>
                  <p>• Live Gold &amp; RBI market headline — Reuters</p>
                  <p>• India 24K/22K &amp; Silver spot outlook — Livemint</p>
                </div>

                <div className="mt-2.5 pt-2 border-t border-sage-200/10 text-[10px] text-sage-300/75">
                  <p>📌 Source: GoldAPI.io · International Spot INR</p>
                </div>

                <div className="mt-2 flex items-center justify-between text-[10px] text-sage-400">
                  <span>Have a great day!</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    07:00 <CheckCheck className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
