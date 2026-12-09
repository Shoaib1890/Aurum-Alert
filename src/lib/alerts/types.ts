import { MetalType } from '@/types/bullion';

export type AlertCondition = 'below' | 'above';
export type AlertSource = 'web' | 'telegram';
export type AlertStorageMode = 'upstash_redis' | 'local_file';

export interface PriceTargetAlert {
  id: string;
  metal: MetalType;
  condition: AlertCondition;
  targetPrice: number;
  /** Optional specific Telegram chat ID (e.g., group or DM where /alert was created). If omitted, broadcasts to all configured chats. */
  chatId?: string;
  label?: string;
  active: boolean;
  source: AlertSource;
  createdAt: string;
  triggeredAt?: string;
  triggeredPrice?: number;
}

export interface CreateAlertInput {
  metal: MetalType;
  condition: AlertCondition;
  targetPrice: number;
  chatId?: string;
  label?: string;
  source?: AlertSource;
}

export interface AlertTriggerMatch {
  alert: PriceTargetAlert;
  currentPrice: number;
  deltaFromTarget: number;
}
