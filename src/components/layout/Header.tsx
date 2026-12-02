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
    <header className="sticky top-0 z-50 bg-plum-950/75 backdrop-blur-2xl border-b border-blush-300/15">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between py-3.5">
          {/* Brand Identity */}
          <a href="#" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blush-500 via-fuchsia-600 to-plum-800 flex items-center justify-center shadow-md shadow-blush-500/25 ring-1 ring-blush-200/30">
              <Coins className="w-4.5 h-4.5 text-gold-200" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold tracking-tight text-white">
                AurumAlert
              </span>
              <span className="hidden sm:inline-flex text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-blush-500/15 text-blush-200 border border-blush-400/25 uppercase tracking-wider">
                INR Spot
              </span>
            </div>
          </a>

          {/* Center Glass Pill Nav */}
          <nav className="hidden md:flex items-center gap-1 bg-plum-900/75 border border-blush-300/15 p-1 rounded-xl text-xs font-medium text-plum-300">
            <a
              href="#desk"
              className="px-3.5 py-1.5 rounded-lg hover:bg-blush-500/15 hover:text-white transition-all"
            >
              Spot Desk
            </a>
            <a
              href="#quotes"
              className="px-3.5 py-1.5 rounded-lg hover:bg-blush-500/15 hover:text-white transition-all"
            >
              Benchmarks
            </a>
            <a
              href="#calculator"
              className="px-3.5 py-1.5 rounded-lg hover:bg-blush-500/15 hover:text-white transition-all"
            >
              Calculator
            </a>
            <a
              href="#trajectory"
              className="px-3.5 py-1.5 rounded-lg hover:bg-blush-500/15 hover:text-white transition-all"
            >
              Trajectory
            </a>
            <a
              href="#alerts"
              className="px-3.5 py-1.5 rounded-lg hover:bg-blush-500/15 hover:text-white transition-all"
            >
              Telegram
            </a>
          </nav>

          {/* Right: Live Clock + Rose Gradient CTA */}
          <div className="flex items-center gap-2.5">
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-plum-900/80 border border-blush-300/15 text-[11px] font-mono text-plum-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="tabular-numbers font-medium">
                {currentTimeIST || 'Syncing IST...'}
              </span>
            </div>

            <a
              href="#alerts"
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-gradient-to-r from-blush-500 to-fuchsia-500 hover:brightness-110 text-white px-3.5 py-2 rounded-xl transition-all shadow-md shadow-blush-600/25"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">07:00 IST Alerts</span>
              <span className="sm:hidden">Alerts</span>
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
