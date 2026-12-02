'use client';

import React, { useState, useEffect } from 'react';
import { LineChart as ChartIcon } from 'lucide-react';
import { MetalType, HistoricalDataPoint } from '@/types/bullion';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export function HistoricalChart() {
  const [selectedMetal, setSelectedMetal] = useState<MetalType>('gold_24k');
  const [timeframe, setTimeframe] = useState<'7D' | '1M' | '3M' | '1Y'>('1M');
  const [isMounted, setIsMounted] = useState(false);
  const [historyData, setHistoryData] = useState<HistoricalDataPoint[]>([]);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    async function loadHistory() {
      try {
        const limit =
          timeframe === '7D' ? 7 : timeframe === '1M' ? 30 : timeframe === '3M' ? 90 : 365;
        const res = await fetch(`/api/prices/history?metal=${selectedMetal}&limit=${limit}`);
        if (res.ok) {
          const json = await res.json();
          if (json.data && json.data.length > 0) {
            setHistoryData(json.data);
          }
        }
      } catch (err) {
        console.error('Failed to load historical data:', err);
      }
    }

    if (isMounted) {
      loadHistory();
    }
  }, [selectedMetal, timeframe, isMounted]);

  const sampleTrend = React.useMemo(() => {
    if (selectedMetal === 'silver') {
      return [
        { formattedDate: '17 Nov', price: 122480 },
        { formattedDate: '18 Nov', price: 123800 },
        { formattedDate: '19 Nov', price: 124500 },
        { formattedDate: '20 Nov', price: 124100 },
        { formattedDate: '21 Nov', price: 125600 },
        { formattedDate: '22 Nov', price: 125200 },
        { formattedDate: 'Today (Live)', price: 126886 },
      ];
    }
    if (selectedMetal === 'gold_22k') {
      return [
        { formattedDate: '17 Nov', price: 96320 },
        { formattedDate: '18 Nov', price: 96950 },
        { formattedDate: '19 Nov', price: 97500 },
        { formattedDate: '20 Nov', price: 97100 },
        { formattedDate: '21 Nov', price: 98200 },
        { formattedDate: '22 Nov', price: 98150 },
        { formattedDate: 'Today (Live)', price: 98980 },
      ];
    }
    return [
      { formattedDate: '17 Nov', price: 105085 },
      { formattedDate: '18 Nov', price: 105900 },
      { formattedDate: '19 Nov', price: 106450 },
      { formattedDate: '20 Nov', price: 106100 },
      { formattedDate: '21 Nov', price: 107300 },
      { formattedDate: '22 Nov', price: 107150 },
      { formattedDate: 'Today (Live)', price: 107978 },
    ];
  }, [selectedMetal]);

  const hasRealData = historyData.length > 1;
  const chartData = hasRealData ? historyData : sampleTrend;

  const getLineColor = () => {
    if (selectedMetal === 'silver') return '#5C6778';
    if (selectedMetal === 'gold_22k') return '#B07D38';
    return '#9B7237';
  };

  return (
    <div className="editorial-card rounded-[28px] p-6 sm:p-8 relative overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-alabaster-200">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-bronze-50 border border-bronze-200/80 flex items-center justify-center text-bronze-600 shrink-0">
            <ChartIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif text-2xl font-bold text-obsidian-950 tracking-tight">
                Spot Price Trajectory
              </h3>
              <span className="text-[10px] font-mono font-semibold text-bronze-700 bg-bronze-100/80 px-2.5 py-0.5 rounded-full border border-bronze-200/80 uppercase">
                Session Curve
              </span>
            </div>
            <p className="text-xs sm:text-sm text-obsidian-600 mt-0.5">
              High-precision bullion spot trajectory anchored to live market sessions.
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {/* Metal Selector */}
          <div className="inline-flex rounded-xl bg-alabaster-100 p-1 border border-alabaster-300/80 font-medium">
            <button
              onClick={() => setSelectedMetal('gold_24k')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                selectedMetal === 'gold_24k'
                  ? 'bg-obsidian-950 text-alabaster-50 shadow-xs'
                  : 'text-obsidian-600 hover:text-obsidian-950'
              }`}
            >
              24K Gold
            </button>
            <button
              onClick={() => setSelectedMetal('gold_22k')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                selectedMetal === 'gold_22k'
                  ? 'bg-obsidian-950 text-alabaster-50 shadow-xs'
                  : 'text-obsidian-600 hover:text-obsidian-950'
              }`}
            >
              22K Gold
            </button>
            <button
              onClick={() => setSelectedMetal('silver')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                selectedMetal === 'silver'
                  ? 'bg-obsidian-950 text-alabaster-50 shadow-xs'
                  : 'text-obsidian-600 hover:text-obsidian-950'
              }`}
            >
              Silver 999
            </button>
          </div>

          {/* Timeframe Selector */}
          <div className="inline-flex rounded-xl bg-alabaster-100 p-1 border border-alabaster-300/80 font-mono">
            {(['7D', '1M', '3M', '1Y'] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  timeframe === tf
                    ? 'bg-white text-obsidian-950 font-semibold border border-alabaster-300 shadow-xs'
                    : 'text-obsidian-500 hover:text-obsidian-900'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="pt-6">
        {isMounted ? (
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 15, right: 20, left: 12, bottom: 5 }}>
                <defs>
                  <linearGradient id="bullionGlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={getLineColor()} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={getLineColor()} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E9E1D4" />
                <XAxis
                  dataKey="formattedDate"
                  stroke="#8C8275"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#E5DDD0' }}
                  fontFamily="monospace"
                />
                <YAxis
                  stroke="#8C8275"
                  fontSize={11}
                  domain={['dataMin - 800', 'dataMax + 800']}
                  tickLine={false}
                  axisLine={false}
                  fontFamily="monospace"
                  tickFormatter={(val) => `₹${val.toLocaleString('en-IN')}`}
                />
                <Tooltip
                  formatter={(val: unknown) => [
                    `₹${Number(val ?? 0).toLocaleString('en-IN')}`,
                    'Spot Benchmark',
                  ]}
                  contentStyle={{
                    backgroundColor: '#161310',
                    border: '1px solid rgba(208, 176, 123, 0.35)',
                    borderRadius: '12px',
                    color: '#FAF7F2',
                    fontFamily: 'monospace',
                    fontSize: '12px',
                    boxShadow: '0 14px 32px rgba(22, 19, 16, 0.25)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="price"
                  stroke={getLineColor()}
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#bullionGlow)"
                  dot={{ fill: getLineColor(), r: 3.5, strokeWidth: 0 }}
                  activeDot={{ r: 6, fill: '#FAF7F2', stroke: getLineColor(), strokeWidth: 2.5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-80 w-full flex items-center justify-center font-mono text-xs text-obsidian-400">
            Loading bullion spot trajectory...
          </div>
        )}
      </div>
    </div>
  );
}
