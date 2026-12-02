import React from 'react';
import { Coins, CircleDot, Shield } from 'lucide-react';
import { PriceCard } from './PriceCard';
import { BullionRate, MetalType } from '@/types/bullion';

interface PriceOverviewProps {
  rates: Record<MetalType, BullionRate>;
}

export function PriceOverview({ rates }: PriceOverviewProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      <PriceCard
        rate={rates.gold_24k}
        accentColor="gold"
        icon={<Coins className="w-5 h-5 text-gold-300" />}
      />

      <PriceCard
        rate={rates.gold_22k}
        accentColor="crown"
        icon={<CircleDot className="w-5 h-5 text-blush-300" />}
      />

      <PriceCard
        rate={rates.silver}
        accentColor="silver"
        icon={<Shield className="w-5 h-5 text-plum-200" />}
      />
    </div>
  );
}
