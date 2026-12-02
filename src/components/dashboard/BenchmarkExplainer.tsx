import React from 'react';
import { Globe } from 'lucide-react';

export function BenchmarkExplainer() {
  return (
    <div className="rounded-3xl bg-sage-200/55 border border-sage-300/80 px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <div className="w-9 h-9 rounded-full bg-sage-50 border border-sage-300 text-jade-700 flex items-center justify-center shrink-0 mt-0.5">
          <Globe className="w-4 h-4" />
        </div>
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-pine-950">
            International Wholesale Spot in INR — Not Official IBJA Domestic Retail Rates
          </div>
          <p className="text-xs text-pine-700 leading-relaxed max-w-4xl">
            Quotes are sourced from <strong>GoldAPI.io</strong> (COMEX/FOREX converted to INR) and exclude India customs duty (BCD), AIDC, state GST (3%), and jeweller making charges.
          </p>
        </div>
      </div>

      <span className="shrink-0 px-3.5 py-1.5 rounded-full bg-sage-50/85 border border-sage-300 font-mono text-[11px] text-pine-700 self-start md:self-center">
        FOREX / INR · Ex-GST
      </span>
    </div>
  );
}
