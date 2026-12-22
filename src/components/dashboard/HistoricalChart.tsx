'use client';

import React, { useState, useEffect } from 'react';
import { MetalType, HistoricalDataPoint, PriceDisplayMode } from '@/types/bullion';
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
  activeMetal: MetalType;
  priceMode?: PriceDisplayMode;
}

export function HistoricalChart({
  activeMetal,
  priceMode = 'india_gst',
}: HistoricalChartProps) {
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
        const res = await fetch(
          `/api/prices/history?metal=${activeMetal}&limit=${limit}&mode=${priceMode}`
        );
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
  }, [activeMetal, timeframe, priceMode, isMounted]);

  const sampleTrend = React.useMemo(() => {
    if (activeMetal === 'silver') {
      return [
        { formattedDate: '17 Nov', price: 122480 },
        { formattedDate: '18 Nov', price: 123800 },
        { formattedDate: '19 Nov', price: 124500 },
        { formattedDate: '20 Nov', price: 124100 },
        { formattedDate: '21 Nov', price: 125600 },
        { formattedDate: '22 Nov', price: 125200 },
        { formattedDate: 'Live', price: 126886 },
      ];
    }
    if (activeMetal === 'gold_22k') {
      return [
        { formattedDate: '17 Nov', price: 96320 },
        { formattedDate: '18 Nov', price: 96950 },
        { formattedDate: '19 Nov', price: 97500 },
        { formattedDate: '20 Nov', price: 97100 },
        { formattedDate: '21 Nov', price: 98200 },
        { formattedDate: '22 Nov', price: 98150 },
        { formattedDate: 'Live', price: 98980 },
      ];
    }
    return [
      { formattedDate: '17 Nov', price: 105085 },
      { formattedDate: '18 Nov', price: 105900 },
      { formattedDate: '19 Nov', price: 106450 },
      { formattedDate: '20 Nov', price: 106100 },
      { formattedDate: '21 Nov', price: 107300 },
      { formattedDate: '22 Nov', price: 107150 },
      { formattedDate: 'Live', price: 107978 },
    ];
  }, [activeMetal]);

  const hasRealData = historyData.length > 1;
  const chartData = hasRealData ? historyData : sampleTrend;

  const prices = chartData.map((d) => d.price);
  const high = prices.length ? Math.max(...prices) : null;
  const low = prices.length ? Math.min(...prices) : null;

  const lineColor =
    activeMetal === 'silver' ? '#2F5347' : activeMetal === 'gold_22k' ? '#9C742B' : '#1E6147';

  return (
    <div className="space-y-4">
      {/* Main Interactive Curve (Robinhood / Apple Stocks Clean Canvas!) */}
      <div className="h-72 sm:h-80 w-full">
        {isMounted ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 12, right: 10, left: 0, bottom: 4 }}>
              <defs>
                <linearGradient id="workspaceCurveGlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={lineColor} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={lineColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="2 6"
                stroke="rgba(20, 40, 34, 0.10)"
                vertical={false}
              />
              <XAxis
                dataKey="formattedDate"
                stroke="#5F8074"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                fontFamily="monospace"
              />
              <YAxis
                orientation="right"
                stroke="#5F8074"
                fontSize={11}
                domain={['dataMin - 600', 'dataMax + 600']}
                tickLine={false}
                axisLine={false}
                fontFamily="monospace"
                width={74}
                tickFormatter={(val) => `₹${val.toLocaleString('en-IN')}`}
              />
              <Tooltip
                formatter={(val: unknown) => [
                  `₹${Number(val ?? 0).toLocaleString('en-IN')}`,
                  'Spot Rate',
                ]}
                contentStyle={{
                  backgroundColor: '#10221C',
                  border: '1px solid rgba(210, 233, 221, 0.25)',
                  borderRadius: '12px',
                  color: '#EEF3F0',
                  fontFamily: 'monospace',
                  fontSize: '12px',
                  boxShadow: '0 14px 30px rgba(15, 30, 25, 0.3)',
                }}
              />
              <Area
                type="monotone"
                dataKey="price"
                stroke={lineColor}
                strokeWidth={2.6}
                fillOpacity={1}
                fill="url(#workspaceCurveGlow)"
                dot={false}
                activeDot={{ r: 6, fill: '#EEF3F0', stroke: lineColor, strokeWidth: 2.5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center font-mono text-xs text-pine-500">
            Loading live chart...
          </div>
        )}
      </div>

      {/* Bottom Robinhood-style Timeframe Bar + Session High/Low */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-pine-900/12">
        <div className="inline-flex items-center gap-1.5 font-mono text-xs">
          {(['7D', '1M', '3M', '1Y'] as const).map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeframe(tf)}
              className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                timeframe === tf
                  ? 'bg-pine-900 text-sage-50 font-semibold shadow-xs'
                  : 'text-pine-600 hover:bg-sage-200/80 hover:text-pine-950'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-5 text-[11px] font-mono text-pine-600">
          <span>
            Range High:{' '}
            <strong className="text-pine-950 tabular-numbers">
              {high ? formatINR(high) : '—'}
            </strong>
          </span>
          <span>
            Range Low:{' '}
            <strong className="text-pine-950 tabular-numbers">
              {low ? formatINR(low) : '—'}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
}
