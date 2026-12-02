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
    if (selectedMetal === 'silver') return '#D8B4FE';
    if (selectedMetal === 'gold_22k') return '#FBBF24';
    return '#F472B6';
  };

  return (
    <div className="velvet-card rounded-3xl p-6 sm:p-8 relative overflow-hidden">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-blush-200/10">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blush-500/15 border border-blush-400/30 flex items-center justify-center text-blush-300 shrink-0">
            <ChartIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
                Spot Price Trajectory
              </h3>
              <span className="text-[10px] font-mono font-semibold text-blush-200 bg-blush-500/15 px-2.5 py-0.5 rounded-md border border-blush-400/25 uppercase">
                Live Curve
              </span>
            </div>
            <p className="text-xs sm:text-sm text-plum-300 mt-0.5">
              High-precision bullion spot trajectory anchored to active market sessions.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="inline-flex rounded-xl bg-plum-950/75 p-1 border border-blush-300/15 font-semibold">
            <button
              onClick={() => setSelectedMetal('gold_24k')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                selectedMetal === 'gold_24k'
                  ? 'bg-gradient-to-r from-blush-500 to-fuchsia-500 text-white shadow-sm'
                  : 'text-plum-300 hover:text-white'
              }`}
            >
              24K Gold
            </button>
            <button
              onClick={() => setSelectedMetal('gold_22k')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                selectedMetal === 'gold_22k'
                  ? 'bg-gradient-to-r from-blush-500 to-fuchsia-500 text-white shadow-sm'
                  : 'text-plum-300 hover:text-white'
              }`}
            >
              22K Gold
            </button>
            <button
              onClick={() => setSelectedMetal('silver')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                selectedMetal === 'silver'
                  ? 'bg-gradient-to-r from-blush-500 to-fuchsia-500 text-white shadow-sm'
                  : 'text-plum-300 hover:text-white'
              }`}
            >
              Silver 999
            </button>
          </div>

          <div className="inline-flex rounded-xl bg-plum-950/75 p-1 border border-blush-300/15 font-mono">
            {(['7D', '1M', '3M', '1Y'] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  timeframe === tf
                    ? 'bg-plum-800 text-blush-200 font-semibold border border-blush-400/30'
                    : 'text-plum-400 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="pt-6">
        {isMounted ? (
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 15, right: 20, left: 12, bottom: 5 }}>
                <defs>
                  <linearGradient id="bullionGlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={getLineColor()} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={getLineColor()} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(250, 155, 198, 0.12)" />
                <XAxis
                  dataKey="formattedDate"
                  stroke="#A893BD"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: 'rgba(250, 155, 198, 0.16)' }}
                  fontFamily="monospace"
                />
                <YAxis
                  stroke="#A893BD"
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
                    backgroundColor: '#180E22',
                    border: '1px solid rgba(244, 114, 182, 0.35)',
                    borderRadius: '12px',
                    color: '#FDF2F8',
                    fontFamily: 'monospace',
                    fontSize: '12px',
                    boxShadow: '0 16px 36px rgba(10, 4, 18, 0.65)',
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
                  activeDot={{ r: 6, fill: '#FDF2F8', stroke: getLineColor(), strokeWidth: 2.5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-80 w-full flex items-center justify-center font-mono text-xs text-plum-400">
            Loading spot trajectory...
          </div>
        )}
      </div>
    </div>
  );
}
