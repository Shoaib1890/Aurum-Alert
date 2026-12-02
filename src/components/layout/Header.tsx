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
    <header className="sticky top-0 z-50 bg-white/75 backdrop-blur-xl border-b border-glacier-300/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-18 py-3.5">
          {/* Brand Identity */}
          <a href="#" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cobalt-600 via-navy-850 to-navy-950 flex items-center justify-center shadow-sm ring-1 ring-cobalt-400/20">
              <Coins className="w-4.5 h-4.5 text-gold-300" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold tracking-tight text-navy-950">
                AurumAlert
              </span>
              <span className="hidden sm:inline-flex text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-cobalt-50 text-cobalt-700 border border-cobalt-200/80 uppercase tracking-wider">
                INR Spot
              </span>
            </div>
          </a>

          {/* Center Segmented Pill Nav */}
          <nav className="hidden md:flex items-center gap-1 bg-glacier-100/90 border border-glacier-300/70 p-1 rounded-xl text-xs font-medium text-navy-600">
            <a
              href="#desk"
              className="px-3.5 py-1.5 rounded-lg hover:bg-white hover:text-navy-950 transition-all"
            >
              Spot Desk
            </a>
            <a
              href="#quotes"
              className="px-3.5 py-1.5 rounded-lg hover:bg-white hover:text-navy-950 transition-all"
            >
              Benchmarks
            </a>
            <a
              href="#calculator"
              className="px-3.5 py-1.5 rounded-lg hover:bg-white hover:text-navy-950 transition-all"
            >
              Calculator
            </a>
            <a
              href="#trajectory"
              className="px-3.5 py-1.5 rounded-lg hover:bg-white hover:text-navy-950 transition-all"
            >
              Trajectory
            </a>
            <a
              href="#alerts"
              className="px-3.5 py-1.5 rounded-lg hover:bg-white hover:text-navy-950 transition-all"
            >
              Telegram
            </a>
          </nav>

          {/* Right: Live Clock + Cobalt Alert Button */}
          <div className="flex items-center gap-2.5">
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-glacier-50 border border-glacier-300/80 text-[11px] font-mono text-navy-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="tabular-numbers font-medium">
                {currentTimeIST || 'Syncing IST...'}
              </span>
            </div>

            <a
              href="#alerts"
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-cobalt-600 hover:bg-cobalt-700 text-white px-3.5 py-2 rounded-xl transition-all shadow-sm"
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
