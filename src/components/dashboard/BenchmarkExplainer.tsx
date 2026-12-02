import React from 'react';

export function BenchmarkExplainer() {
  return (
    <div className="border-l-2 border-jade-600 pl-5 py-1 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-jade-700 font-semibold">
          Market Disclosure • International Wholesale Spot in INR
        </div>
        <p className="text-xs text-pine-700 leading-relaxed max-w-4xl">
          Rates are sourced from <strong>GoldAPI.io</strong> and represent <strong>pure international bullion spot prices (COMEX/FOREX)</strong> converted to Indian Rupees. They <strong>exclude</strong> India customs duty (BCD), AIDC, local landing margins, GST (3%), and showroom making charges, and are not official IBJA domestic retail benchmark rates.
        </p>
      </div>

      <div className="shrink-0 font-mono text-[11px] text-pine-600">
        FOREX / INR · Ex-Customs &amp; GST
      </div>
    </div>
  );
}
