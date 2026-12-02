'use client';

import React, { useState, useEffect } from 'react';
import { Coins, Send } from 'lucide-react';

export function Header() {
  const [currentTimeIST, setCurrentTimeIST] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const istTime = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(now);
      setCurrentTimeIST(istTime + ' IST');
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="sticky top-0 z-50 bg-sage-100/75 backdrop-blur-2xl border-b border-sage-300/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between py-3.5">
          {/* Brand Mark */}
          <a href="#" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-jade-600 via-pine-900 to-pine-950 flex items-center justify-center shadow-md shadow-pine-950/20 ring-2 ring-sage-50/70">
              <Coins className="w-4 h-4 text-gold-200" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold tracking-tight text-pine-950">
                AurumAlert
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-pine-900/10 text-pine-800">
                <span className="w-1.5 h-1.5 rounded-full bg-jade-500" />
                LIVE
              </span>
            </div>
          </a>

          {/* Center Floating Capsule Navigation Dock */}
          <nav className="hidden md:flex items-center gap-1 bg-sage-50/80 backdrop-blur-md border border-sage-300/70 px-1.5 py-1 rounded-full shadow-xs text-xs font-medium text-pine-700">
            <a
              href="#desk"
              className="px-4 py-1.5 rounded-full hover:bg-pine-900 hover:text-sage-50 transition-all"
            >
              Overview
            </a>
            <a
              href="#quotes"
              className="px-4 py-1.5 rounded-full hover:bg-pine-900 hover:text-sage-50 transition-all"
            >
              Live Rates
            </a>
            <a
              href="#trajectory"
              className="px-4 py-1.5 rounded-full hover:bg-pine-900 hover:text-sage-50 transition-all"
            >
              Trajectory
            </a>
            <a
              href="#calculator"
              className="px-4 py-1.5 rounded-full hover:bg-pine-900 hover:text-sage-50 transition-all"
            >
              Valuation
            </a>
            <a
              href="#alerts"
              className="px-4 py-1.5 rounded-full hover:bg-pine-900 hover:text-sage-50 transition-all"
            >
              Telegram
            </a>
          </nav>

          {/* Right Clock + Pill CTA */}
          <div className="flex items-center gap-2.5">
            <div className="hidden lg:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sage-50/75 border border-sage-300/70 text-[11px] font-mono text-pine-800">
              <span className="w-1.5 h-1.5 rounded-full bg-jade-500 animate-pulse" />
              <span className="tabular-numbers font-medium">
                {currentTimeIST || 'Syncing IST...'}
              </span>
            </div>

            <a
              href="#alerts"
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-pine-900 hover:bg-pine-800 text-sage-50 px-4 py-2 rounded-full transition-all shadow-md shadow-pine-950/15"
            >
              <Send className="w-3.5 h-3.5 text-gold-200" />
              <span className="hidden sm:inline">07:00 AM Alerts</span>
              <span className="sm:hidden">Alerts</span>
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
