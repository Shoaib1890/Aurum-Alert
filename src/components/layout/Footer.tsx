import React from 'react';
import { Coins } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-blush-300/15 bg-plum-950/75 backdrop-blur-xl text-plum-300 text-xs font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blush-500 to-fuchsia-600 flex items-center justify-center shadow-sm">
                <Coins className="w-4 h-4 text-gold-200" />
              </div>
              <span className="font-display text-base font-bold text-white">
                AurumAlert
              </span>
            </div>
            <p className="text-plum-400 leading-relaxed text-xs max-w-md">
              Real-time Indian bullion spot terminal combining live GoldAPI.io pricing, interactive 3D WebGL specimen inspection, portfolio valuation math, and exact 07:00 AM IST Telegram group &amp; DM broadcasts.
            </p>
          </div>

          <div>
            <div className="text-white font-semibold text-xs uppercase tracking-wider mb-3">
              Assay Benchmarks
            </div>
            <ul className="space-y-1.5 text-xs text-plum-400">
              <li>24K Fine Gold — 999.9 Purity (10g)</li>
              <li>22K Crown Gold — 916 Hallmark (10g)</li>
              <li>Fine Silver — 999.0 Kilo Bar (1kg)</li>
              <li>Source — GoldAPI.io (FOREX / INR)</li>
            </ul>
          </div>

          <div>
            <div className="text-white font-semibold text-xs uppercase tracking-wider mb-3">
              Cloud Automation
            </div>
            <ul className="space-y-1.5 text-xs text-plum-400">
              <li>Scheduler — cron-job.org (Asia/Kolkata)</li>
              <li>Dispatch — Daily 07:00:00 AM IST</li>
              <li>Targets — Telegram Group + DM</li>
              <li>Security — Bearer CRON_SECRET</li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-blush-200/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-plum-400 text-[11px]">
          <p>© {new Date().getFullYear()} AurumAlert • Real-Time Indian Bullion Spot Desk</p>
          <div className="flex items-center gap-2 font-mono text-[11px] text-plum-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>Zero Paid Infrastructure • Exact 07:00 AM IST Cron</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
