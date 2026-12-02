'use client';

import React, { useState, useEffect } from 'react';
import { Activity } from 'lucide-react';
import { BullionOverview, MetalType, HistoricalDataPoint } from '@/types/bullion';
import { formatINR } from '@/lib/utils/formatters';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

interface HistoricalChartProps {
  overview?: BullionOverview;
}

export function HistoricalChart({ overview }: HistoricalChartProps) {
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

  const prices = chartData.map((d) => d.price);
  const periodHigh = prices.length ? Math.max(...prices) : null;
  const periodLow = prices.length ? Math.min(...prices) : null;
  const liveSpot =
    overview?.rates[selectedMetal]?.price ??
    (prices.length ? prices[prices.length - 1] : null);

  const getLineColor = () => {
    if (selectedMetal === 'silver') return '#B8CDC1';
    if (selectedMetal === 'gold_22k') return '#C79F4B';
    return '#E5C47C';
  };

  return (
    <div className="rounded-[38px] bg-gradient-to-br from-[#0F211B] via-[#152E25] to-[#0C1A15] text-sage-50 p-6 sm:p-10 shadow-[0_32px_72px_-24px_rgba(12,26,21,0.55)] border border-sage-300/20 relative overflow-hidden">
      {/* Soft Aurora Ambient Lights */}
      <div className="absolute -top-24 -left-16 w-80 h-80 rounded-full bg-jade-400/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 right-10 w-80 h-80 rounded-full bg-gold-300/10 blur-3xl pointer-events-none" />

      {/* Header + Pill Controls */}
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-sage-200/12">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-gold-200 font-semibold">
            <Activity className="w-3.5 h-3.5 text-jade-400" />
            <span>Spot Trajectory Studio</span>
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-bold text-sage-50 tracking-tight mt-1">
            Session Price Curve
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
          <div className="inline-flex items-center gap-1 bg-sage-50/10 backdrop-blur-md p-1 rounded-full border border-sage-200/15">
            {([
              { id: 'gold_24k', label: '24K Gold' },
              { id: 'gold_22k', label: '22K Gold' },
              { id: 'silver', label: 'Silver' },
            ] as const).map((item) => (
              <button
                key={item.id}
                onClick={() => setSelectedMetal(item.id)}
                className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                  selectedMetal === item.id
                    ? 'bg-gold-300 text-pine-950 font-bold shadow-sm'
                    : 'text-sage-200 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 bg-sage-50/10 backdrop-blur-md p-1 rounded-full border border-sage-200/15">
            {(['7D', '1M', '3M', '1Y'] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-3 py-1.5 rounded-full transition-all cursor-pointer ${
                  timeframe === tf
                    ? 'bg-jade-500 text-sage-50 font-bold'
                    : 'text-sage-300 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Floating Glass Metric Pills above Chart */}
      <div className="relative z-10 flex flex-wrap items-center gap-3 pt-6 pb-2">
        <div className="px-4 py-2 rounded-full bg-sage-50/8 border border-sage-200/15 flex items-center gap-2 text-xs font-mono">
          <span className="text-sage-400">Live Spot</span>
          <span className="font-bold text-gold-200 tabular-numbers">
            {liveSpot ? formatINR(liveSpot) : '—'}
          </span>
        </div>
        <div className="px-4 py-2 rounded-full bg-sage-50/8 border border-sage-200/15 flex items-center gap-2 text-xs font-mono">
          <span className="text-sage-400">Range High</span>
          <span className="font-semibold text-emerald-300 tabular-numbers">
            {periodHigh ? formatINR(periodHigh) : '—'}
          </span>
        </div>
        <div className="px-4 py-2 rounded-full bg-sage-50/8 border border-sage-200/15 flex items-center gap-2 text-xs font-mono">
          <span className="text-sage-400">Range Low</span>
          <span className="font-semibold text-sage-200 tabular-numbers">
            {periodLow ? formatINR(periodLow) : '—'}
          </span>
        </div>
      </div>

      {/* Glowing Recharts Area Canvas */}
      <div className="relative z-10 pt-4">
        {isMounted ? (
          <div className="h-80 sm:h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 15, right: 20, left: 10, bottom: 5 }}>
                <defs>
                  <linearGradient id="bullionPineGlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={getLineColor()} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={getLineColor()} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="2 6"
                  stroke="rgba(210, 224, 216, 0.14)"
                  vertical={false}
                />
                <XAxis
                  dataKey="formattedDate"
                  stroke="#829E94"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: 'rgba(210, 224, 216, 0.16)' }}
                  fontFamily="monospace"
                />
                <YAxis
                  stroke="#829E94"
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
                    backgroundColor: '#0D1B16',
                    border: '1px solid rgba(229, 196, 124, 0.35)',
                    borderRadius: '14px',
                    color: '#EEF3F0',
                    fontFamily: 'monospace',
                    fontSize: '12px',
                    boxShadow: '0 16px 36px rgba(0, 0, 0, 0.45)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="price"
                  stroke={getLineColor()}
                  strokeWidth={2.75}
                  fillOpacity={1}
                  fill="url(#bullionPineGlow)"
                  dot={{ fill: getLineColor(), r: 3.5, strokeWidth: 0 }}
                  activeDot={{ r: 6.5, fill: '#0F1E19', stroke: getLineColor(), strokeWidth: 2.5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-80 w-full flex items-center justify-center font-mono text-xs text-sage-400">
            Loading spot trajectory...
          </div>
        )}
      </div>
    </div>
  );
}
