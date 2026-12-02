import React from 'react';
import { Coins } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-24 border-t border-alabaster-300/80 bg-white/75 backdrop-blur-md text-obsidian-600 text-xs font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-10">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-obsidian-950 flex items-center justify-center">
                <Coins className="w-4 h-4 text-bronze-300" />
              </div>
              <span className="font-serif text-lg font-bold text-obsidian-950">
                AurumAlert
              </span>
            </div>
            <p className="text-obsidian-600 leading-relaxed text-xs max-w-md">
              A calm, precision bullion benchmark desk for Indian investors, treasuries, and jewellers. Features real-time WebGL 3D specimen inspection, live valuation math, and punctual 07:00 AM IST Telegram group &amp; DM broadcasts.
            </p>
          </div>

          <div>
            <div className="text-obsidian-950 font-semibold text-xs uppercase tracking-wider mb-3">
              Assay Standards
            </div>
            <ul className="space-y-2 text-xs text-obsidian-600">
              <li>24K Fine Gold — 999.9 Purity (10g)</li>
              <li>22K Crown Gold — 916 Hallmark (10g)</li>
              <li>Fine Silver — 999.0 Kilo Bar (1kg)</li>
              <li>Spot Feed — GoldAPI.io (FOREX / INR)</li>
            </ul>
          </div>

          <div>
            <div className="text-obsidian-950 font-semibold text-xs uppercase tracking-wider mb-3">
              Automation Desk
            </div>
            <ul className="space-y-2 text-xs text-obsidian-600">
              <li>Cloud Cron — cron-job.org (Asia/Kolkata)</li>
              <li>Schedule — Daily 07:00:00 AM IST</li>
              <li>Delivery — Telegram Group + Personal DM</li>
              <li>Security — Bearer CRON_SECRET Auth</li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-alabaster-300/70 flex flex-col sm:flex-row items-center justify-between gap-4 text-obsidian-500 text-[11px]">
          <p>© {new Date().getFullYear()} AurumAlert Bullion Desk. International Spot Benchmarked in INR.</p>
          <div className="flex items-center gap-2 font-mono text-[11px] text-obsidian-600">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            <span>Zero Paid Infrastructure • Live Cloud Broadcast</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
