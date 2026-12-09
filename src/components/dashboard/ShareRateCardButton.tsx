'use client';

import React, { useState } from 'react';
import { Download, Check } from 'lucide-react';
import { BullionOverview } from '@/types/bullion';
import {
  formatINR,
  formatChangeDelta,
  formatPercentage,
} from '@/lib/utils/formatters';

interface ShareRateCardButtonProps {
  overview: BullionOverview;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function ShareRateCardButton({ overview }: ShareRateCardButtonProps) {
  const [downloaded, setDownloaded] = useState(false);

  const handleExportCard = async () => {
    if (!overview.hasData) return;

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Deep Evergreen Pine Luxury Background
    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1080);
    bgGrad.addColorStop(0, '#163128');
    bgGrad.addColorStop(0.55, '#10221C');
    bgGrad.addColorStop(1, '#091410');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 1080);

    // Ambient soft glows
    const topGlow = ctx.createRadialGradient(880, 140, 20, 880, 140, 380);
    topGlow.addColorStop(0, 'rgba(79, 166, 132, 0.24)');
    topGlow.addColorStop(1, 'rgba(79, 166, 132, 0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, 1080, 1080);

    const botGlow = ctx.createRadialGradient(200, 920, 20, 200, 920, 360);
    botGlow.addColorStop(0, 'rgba(229, 196, 124, 0.16)');
    botGlow.addColorStop(1, 'rgba(229, 196, 124, 0)');
    ctx.fillStyle = botGlow;
    ctx.fillRect(0, 0, 1080, 1080);

    // Subtle Outer Gold Frame
    drawRoundedRect(ctx, 36, 36, 1008, 1008, 42);
    ctx.strokeStyle = 'rgba(217, 185, 114, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 2. Top Brand Header
    const todayFormatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date());

    // Brand badge icon
    drawRoundedRect(ctx, 84, 88, 72, 72, 20);
    const badgeGrad = ctx.createLinearGradient(84, 88, 156, 160);
    badgeGrad.addColorStop(0, '#F6D178');
    badgeGrad.addColorStop(1, '#A67E31');
    ctx.fillStyle = badgeGrad;
    ctx.fill();

    ctx.fillStyle = '#0F1E19';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Au', 120, 135);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#EEF3F0';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText('AURUM ALERT', 178, 124);

    ctx.fillStyle = '#D9B972';
    ctx.font = '600 22px monospace';
    ctx.fillText(`DAILY BULLION RATES  •  ${todayFormatted.toUpperCase()}`, 178, 158);

    // Hairline divider
    ctx.strokeStyle = 'rgba(210, 224, 216, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(84, 202);
    ctx.lineTo(996, 202);
    ctx.stroke();

    // 3. Three Rate Panels (24K Gold, 22K Gold, Silver 999)
    const rows = [
      {
        title: '24K FINE GOLD',
        subtitle: '999.9 Purity • Per 10 Grams',
        rate: overview.rates.gold_24k,
        accent: '#F6D178',
      },
      {
        title: '22K CROWN GOLD',
        subtitle: '916 Hallmark • Per 10 Grams',
        rate: overview.rates.gold_22k,
        accent: '#E5B84B',
      },
      {
        title: 'FINE SILVER 999',
        subtitle: '999.0 Purity • Per 1 Kilogram',
        rate: overview.rates.silver,
        accent: '#CBD5DC',
      },
    ];

    rows.forEach((row, index) => {
      const y = 248 + index * 212;
      drawRoundedRect(ctx, 84, y, 912, 180, 28);
      ctx.fillStyle = 'rgba(238, 244, 240, 0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(210, 224, 216, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Left accent bar
      drawRoundedRect(ctx, 84, y + 36, 8, 108, 4);
      ctx.fillStyle = row.accent;
      ctx.fill();

      // Left metal title & purity
      ctx.textAlign = 'left';
      ctx.fillStyle = row.accent;
      ctx.font = 'bold 26px monospace';
      ctx.fillText(row.title, 124, y + 74);

      ctx.fillStyle = '#9FB8AA';
      ctx.font = '500 22px sans-serif';
      ctx.fillText(row.subtitle, 124, y + 114);

      if (row.rate.previousClose) {
        ctx.fillStyle = '#7C988A';
        ctx.font = '500 18px monospace';
        ctx.fillText(`Prior Close: ${formatINR(row.rate.previousClose)}`, 124, y + 148);
      }

      // Right price & delta
      ctx.textAlign = 'right';
      ctx.fillStyle = '#F8FBF9';
      ctx.font = 'bold 54px monospace';
      ctx.fillText(formatINR(row.rate.price), 956, y + 92);

      const isUp = (row.rate.changeAmount ?? 0) >= 0;
      const deltaText = `${formatChangeDelta(row.rate.changeAmount)} (${formatPercentage(row.rate.changePercentage)})`;
      ctx.fillStyle = isUp ? '#6EE7B7' : '#FDA4AF';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(deltaText, 956, y + 142);
    });

    // 4. Footer Telemetry Bar
    const ratio =
      overview.rates.gold_24k.price && overview.rates.silver.price
        ? (
            overview.rates.gold_24k.price /
            10 /
            (overview.rates.silver.price / 1000)
          ).toFixed(2)
        : '—';

    ctx.strokeStyle = 'rgba(210, 224, 216, 0.16)';
    ctx.beginPath();
    ctx.moveTo(84, 916);
    ctx.lineTo(996, 916);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#D9B972';
    ctx.font = '600 22px monospace';
    ctx.fillText(`AU/AG RATIO: ${ratio}x  •  07:00 AM IST ALERTS`, 84, 962);

    ctx.fillStyle = '#829E94';
    ctx.font = '500 18px sans-serif';
    ctx.fillText('International Spot Converted to INR (Ex-Customs & GST)', 84, 996);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#EEF3F0';
    ctx.font = '600 22px monospace';
    ctx.fillText('aurumalert.vercel.app', 996, 976);

    // Download PNG
    const dateSlug = new Date().toISOString().slice(0, 10);
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `aurum-alert-rates-${dateSlug}.png`;
    link.href = dataUrl;
    link.click();

    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  };

  return (
    <button
      type="button"
      onClick={handleExportCard}
      disabled={!overview.hasData}
      title="Download Today's Shareable Bullion Rate Card PNG"
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sage-50/90 hover:bg-sage-50 border border-sage-300 text-pine-900 text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-xs"
    >
      {downloaded ? (
        <>
          <Check className="w-3.5 h-3.5 text-jade-600" />
          <span className="hidden sm:inline text-jade-700">Saved PNG</span>
        </>
      ) : (
        <>
          <Download className="w-3.5 h-3.5 text-jade-700" />
          <span className="hidden sm:inline">Rate Card</span>
        </>
      )}
    </button>
  );
}
