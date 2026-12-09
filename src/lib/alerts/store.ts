import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { AlertStorageMode, CreateAlertInput, PriceTargetAlert } from './types';

const REDIS_KEY = 'aurum_alert:price_targets:v1';
const MAX_STORED_ALERTS = 50;

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const LOCAL_DATA_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'aurum-alert-data')
  : path.join(process.cwd(), '.data');
const LOCAL_ALERTS_FILE = path.join(LOCAL_DATA_DIR, 'price-alerts.json');

interface UpstashConfig {
  url: string;
  token: string;
}

function getUpstashConfig(): UpstashConfig | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (
    !url ||
    !token ||
    url.includes('your-upstash') ||
    token.includes('your-upstash')
  ) {
    return null;
  }

  return { url: url.replace(/\/+$/, ''), token };
}

async function upstashCommand<T = unknown>(
  config: UpstashConfig,
  command: (string | number)[]
): Promise<T | null> {
  const res = await fetch(config.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Upstash Redis HTTP ${res.status}: ${res.statusText}`);
  }

  const data = (await res.json()) as { result?: T; error?: string };
  if (data.error) {
    throw new Error(`Upstash Redis error: ${data.error}`);
  }
  return (data.result ?? null) as T | null;
}

function readLocalAlerts(): PriceTargetAlert[] {
  try {
    if (!fs.existsSync(LOCAL_ALERTS_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(LOCAL_ALERTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalAlerts(alerts: PriceTargetAlert[]): void {
  try {
    if (!fs.existsSync(LOCAL_DATA_DIR)) {
      fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_ALERTS_FILE, JSON.stringify(alerts, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[PriceAlertStore] Failed to persist local alerts file:', err);
  }
}

export class PriceAlertStore {
  public getStorageMode(): AlertStorageMode {
    return getUpstashConfig() ? 'upstash_redis' : 'local_file';
  }

  private async readAll(): Promise<PriceTargetAlert[]> {
    const upstash = getUpstashConfig();
    if (upstash) {
      try {
        const raw = await upstashCommand<string | null>(upstash, ['GET', REDIS_KEY]);
        if (!raw) return [];
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        return Array.isArray(parsed) ? parsed : [];
      } catch (err) {
        console.warn('[PriceAlertStore] Upstash read failed, falling back to local file:', err);
        return readLocalAlerts();
      }
    }
    return readLocalAlerts();
  }

  private async writeAll(alerts: PriceTargetAlert[]): Promise<void> {
    const trimmed = alerts.slice(0, MAX_STORED_ALERTS);
    const upstash = getUpstashConfig();

    if (upstash) {
      try {
        await upstashCommand(upstash, ['SET', REDIS_KEY, JSON.stringify(trimmed)]);
        return;
      } catch (err) {
        console.warn('[PriceAlertStore] Upstash write failed, falling back to local file:', err);
      }
    }

    writeLocalAlerts(trimmed);
  }

  public async listAlerts(chatId?: string): Promise<PriceTargetAlert[]> {
    const all = await this.readAll();
    if (!chatId) return all;
    return all.filter((a) => !a.chatId || a.chatId === chatId);
  }

  public async createAlert(input: CreateAlertInput): Promise<PriceTargetAlert> {
    const all = await this.readAll();
    const id = crypto.randomBytes(3).toString('hex'); // 6-char easy-to-type ID (e.g., "a8f2c1")

    const next: PriceTargetAlert = {
      id,
      metal: input.metal,
      condition: input.condition,
      targetPrice: Math.round(input.targetPrice),
      chatId: input.chatId,
      label: input.label,
      active: true,
      source: input.source ?? 'web',
      createdAt: new Date().toISOString(),
    };

    await this.writeAll([next, ...all]);
    return next;
  }

  public async deleteAlert(id: string): Promise<boolean> {
    const cleanId = id.trim().toLowerCase();
    const all = await this.readAll();
    const filtered = all.filter((a) => a.id.toLowerCase() !== cleanId);
    if (filtered.length === all.length) {
      return false;
    }
    await this.writeAll(filtered);
    return true;
  }

  public async toggleAlert(id: string, active: boolean): Promise<PriceTargetAlert | null> {
    const cleanId = id.trim().toLowerCase();
    const all = await this.readAll();
    let updated: PriceTargetAlert | null = null;

    const nextList = all.map((alert) => {
      if (alert.id.toLowerCase() !== cleanId) return alert;
      updated = {
        ...alert,
        active,
        // Re-arming an alert clears previous triggeredAt so it can fire again
        triggeredAt: active ? undefined : alert.triggeredAt,
        triggeredPrice: active ? undefined : alert.triggeredPrice,
      };
      return updated;
    });

    if (!updated) return null;
    await this.writeAll(nextList);
    return updated;
  }

  public async markTriggered(
    triggeredMap: Map<string, number>
  ): Promise<void> {
    if (triggeredMap.size === 0) return;
    const all = await this.readAll();
    const now = new Date().toISOString();

    const nextList = all.map((alert) => {
      const hitPrice = triggeredMap.get(alert.id);
      if (hitPrice === undefined) return alert;
      return {
        ...alert,
        active: false,
        triggeredAt: now,
        triggeredPrice: hitPrice,
      };
    });

    await this.writeAll(nextList);
  }
}

export const priceAlertStore = new PriceAlertStore();
