import React from 'react';
import { Clock, Users, ShieldCheck, CheckCheck, Send } from 'lucide-react';
import { ManualTriggerButton } from './ManualTriggerButton';
import { PriceAlertsPanel } from './PriceAlertsPanel';
import { WebPushSubscriptionCard } from './WebPushSubscriptionCard';
import { BullionOverview, NotificationScheduleConfig } from '@/types/bullion';

interface NotificationSettingsProps {
  config: NotificationScheduleConfig;
  overview: BullionOverview;
}

export function NotificationSettings({
  config: _config,
  overview,
}: NotificationSettingsProps) {
  return (
    <div className="space-y-10">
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
                <p className="text-sage-50 font-semibold">Good Morning — Today</p>

                <div className="mt-3 space-y-0.5">
                  <p className="text-gold-200 font-semibold">Gold (10g)</p>
                  <p>24K: ₹1,13,392 (+₹1,869 / +1.68%)</p>
                  <p>22K: ₹1,03,943 (+₹1,713 / +1.68%)</p>
                </div>

                <div className="mt-2.5 space-y-0.5">
                  <p className="text-sage-50 font-semibold">Silver (1kg)</p>
                  <p>999: ₹1,38,306 (+₹1,244 / +0.91%)</p>
                </div>

                <div className="mt-2.5 space-y-1">
                  <p className="text-gold-200 font-semibold">Top News</p>
                  <p className="text-sage-200">
                    • Gold price drop draws Indian buyers back as markets eye global cues —{' '}
                    <span className="italic text-sage-300">Reuters</span>
                  </p>
                  <p className="text-sage-200">
                    • Silver rallies on industrial demand and firm global spot trend —{' '}
                    <span className="italic text-sage-300">Livemint</span>
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-end text-[10px] text-emerald-300">
                  <span className="inline-flex items-center gap-1">
                    07:00 <CheckCheck className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <WebPushSubscriptionCard />

    <PriceAlertsPanel overview={overview} />
    </div>
  );
}
