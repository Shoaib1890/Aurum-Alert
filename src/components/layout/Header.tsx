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
    <header className="sticky top-0 z-50 bg-alabaster-100/85 backdrop-blur-xl border-b border-alabaster-300/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Brand Identity */}
          <a href="#" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-obsidian-950 flex items-center justify-center shadow-sm group-hover:bg-obsidian-800 transition-colors">
              <Coins className="w-5 h-5 text-bronze-300" />
            </div>
            <div className="leading-none">
              <div className="font-serif text-xl font-bold tracking-tight text-obsidian-950">
                AurumAlert
              </div>
              <div className="text-[10px] font-sans font-semibold tracking-[0.22em] text-obsidian-500 uppercase mt-1">
                BULLION DESK
              </div>
            </div>
          </a>

          {/* Center Navigation */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-obsidian-600">
            <a href="#quotes" className="hover:text-obsidian-950 transition-colors">
              Live Quotes
            </a>
            <a href="#calculator" className="hover:text-obsidian-950 transition-colors">
              Calculator
            </a>
            <a href="#trajectory" className="hover:text-obsidian-950 transition-colors">
              Trajectory
            </a>
            <a href="#alerts" className="hover:text-obsidian-950 transition-colors">
              Telegram Desk
            </a>
          </nav>

          {/* Right Header: Live IST Clock & Telegram Pill */}
          <div className="flex items-center gap-3.5">
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 border border-alabaster-300 text-xs font-mono text-obsidian-700 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
              <span className="tabular-numbers font-medium">
                {currentTimeIST || 'Syncing IST...'}
              </span>
            </div>

            <a
              href="#alerts"
              className="inline-flex items-center gap-2 text-xs font-medium bg-obsidian-950 hover:bg-obsidian-800 text-alabaster-50 px-4 py-2.5 rounded-xl transition-all shadow-sm"
            >
              <Send className="w-3.5 h-3.5 text-bronze-300" />
              <span className="hidden sm:inline">07:00 AM Alerts</span>
              <span className="sm:hidden">Alerts</span>
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
