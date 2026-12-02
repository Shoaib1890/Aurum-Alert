import React from 'react';
import { Globe, ShieldAlert } from 'lucide-react';

export function BenchmarkExplainer() {
  return (
    <div className="rounded-2xl p-5 sm:p-6 bg-bronze-50/90 border border-bronze-200/80 shadow-xs">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-white border border-bronze-200/80 text-bronze-600 flex items-center justify-center shrink-0 mt-0.5">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-[10px] font-mono font-semibold uppercase tracking-widest text-bronze-700 bg-white border border-bronze-200/90 px-2.5 py-0.5 rounded-full">
                Regulatory Disclosure
              </span>
              <h3 className="text-sm font-semibold text-obsidian-950">
                International Wholesale Spot in INR — Not Official IBJA Domestic Retail Rates
              </h3>
            </div>
            <p className="text-xs text-obsidian-600 leading-relaxed max-w-4xl">
              Rates displayed are sourced from <strong>GoldAPI.io</strong> and represent <strong>pure international bullion spot prices (COMEX/FOREX)</strong> converted directly into Indian Rupees. They <strong>exclude</strong> India basic customs duty (BCD), Agriculture Infrastructure Development Cess (AIDC), local landing margins, GST (3%), and showroom making charges.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 font-mono text-[11px]">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-bronze-200/80 text-bronze-700">
            <Globe className="w-3.5 h-3.5 text-bronze-500" />
            <span>FOREX / INR</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-alabaster-300 text-obsidian-600">
            <span>Ex-Customs &amp; GST</span>
          </div>
        </div>
      </div>
    </div>
  );
}
