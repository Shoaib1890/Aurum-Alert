import { BullionOverview } from '@/types/bullion';
import { BullionNewsItem } from '@/lib/news/types';
import {
  TelegramSendMessagePayload,
  TelegramApiResponse,
  DispatchLogEntry,
} from './types';
import { dispatchLogManager } from './dispatch-log';
import { formatINR, formatChangeDelta, formatPercentage } from '@/lib/utils/formatters';

export class TelegramNotificationService {
  /**
   * Collects all configured Telegram Chat IDs (personal DM + group/channel IDs).
   * Supports both comma-separated TELEGRAM_CHAT_ID and dedicated TELEGRAM_GROUP_CHAT_ID.
   */
  public getTargetChatIds(): string[] {
    const rawValues = [
      process.env.TELEGRAM_CHAT_ID || '',
      process.env.TELEGRAM_GROUP_CHAT_ID || '',
    ];

    const ids: string[] = [];
    for (const raw of rawValues) {
      for (const part of raw.split(',')) {
        const cleaned = part.trim();
        if (cleaned && !cleaned.includes('your-')) {
          ids.push(cleaned);
        }
      }
    }

    return Array.from(new Set(ids));
  }

  /**
   * Masks a single chat ID for safe logging and display (e.g., "624****151" or "-100****890")
   */
  public maskChatId(chatId: string): string {
    const trimmed = chatId.trim();
    if (trimmed.length <= 4) return '****';
    const prefixLen = trimmed.startsWith('-') ? 4 : 3;
    return `${trimmed.slice(0, prefixLen)}****${trimmed.slice(-3)}`;
  }

  /**
   * Masks an array of chat IDs into a readable summary string
   */
  public maskChatIds(chatIds: string[]): string {
    if (chatIds.length === 0) return 'unconfigured';
    return chatIds.map((id) => this.maskChatId(id)).join(', ');
  }

  /**
   * Sanitizes external news headlines so special characters never break Telegram Markdown parsing,
   * while preserving the full headline without cutting it off.
   */
  private sanitizeMarkdownText(text: string): string {
    return text
      .replace(/[*_`[\]]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Generates a clean, scannable daily bullion update focused strictly on
   * Gold/Silver prices, hikes/drops, and full top headlines.
   */
  public formatMessageBody(
    overview: BullionOverview,
    news: BullionNewsItem[] = []
  ): string {
    const today = new Date();
    const formattedDate = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(today);

    const gold24k = overview.rates.gold_24k;
    const gold22k = overview.rates.gold_22k;
    const silver = overview.rates.silver;

    const g24Move = `${formatChangeDelta(gold24k.changeAmount)} / ${formatPercentage(gold24k.changePercentage)}`;
    const g22Move = `${formatChangeDelta(gold22k.changeAmount)} / ${formatPercentage(gold22k.changePercentage)}`;
    const silverMove = `${formatChangeDelta(silver.changeAmount)} / ${formatPercentage(silver.changePercentage)}`;

    // Prefer complete (non-truncated) headlines from distinct publishers
    const isTruncated = (t: string) => /(\.\.\.|…)\s*$/.test(t.trim());
    const orderedNews = [
      ...news.filter((item) => !isTruncated(item.title)),
      ...news.filter((item) => isTruncated(item.title)),
    ];

    const topHeadlines: BullionNewsItem[] = [];
    const usedSources = new Set<string>();
    for (const item of orderedNews) {
      const srcKey = item.source.toLowerCase();
      if (usedSources.has(srcKey)) continue;
      usedSources.add(srcKey);
      topHeadlines.push(item);
      if (topHeadlines.length >= 2) break;
    }

    const newsBlock =
      topHeadlines.length > 0
        ? `\n\n*Top News*\n${topHeadlines
            .map(
              (item) =>
                `• ${this.sanitizeMarkdownText(item.title)} — _${this.sanitizeMarkdownText(item.source)}_`
            )
            .join('\n')}`
        : '';

    return `Good Morning — ${formattedDate}

*Gold (10g)*
24K: ${formatINR(gold24k.price)} (${g24Move})
22K: ${formatINR(gold22k.price)} (${g22Move})

*Silver (1kg)*
999: ${formatINR(silver.price)} (${silverMove})${newsBlock}`;
  }

  /**
   * Gets current date key in IST (YYYY-MM-DD)
   */
  public getTodayISTDateKey(): string {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(new Date());
  }

  /**
   * Sends a single Telegram message to a specific chat (DM or Group),
   * optionally replying to a specific message ID.
   * Automatically retries without Markdown if Telegram rejects formatting characters.
   */
  public async sendTextMessage(
    chatId: string | number,
    text: string,
    options: { replyToMessageId?: number; parseMode?: 'Markdown' | 'plain' } = {}
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!botToken) {
      return { success: false, error: 'TELEGRAM_BOT_TOKEN is not configured.' };
    }

    const endpoint = `https://api.telegram.org/bot${botToken}/sendMessage`;

    const attemptSend = async (useMarkdown: boolean) => {
      const payload: Record<string, unknown> = {
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      };
      if (useMarkdown) {
        payload.parse_mode = 'Markdown';
      }
      if (options.replyToMessageId) {
        payload.reply_to_message_id = options.replyToMessageId;
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as TelegramApiResponse;
      return { ok: response.ok, status: response.status, data };
    };

    try {
      const useMarkdown = options.parseMode !== 'plain';
      let result = await attemptSend(useMarkdown);

      // If Markdown parsing fails (HTTP 400), retry cleanly as plain text
      if (!result.ok && useMarkdown && result.status === 400) {
        result = await attemptSend(false);
      }

      if (!result.ok) {
        return {
          success: false,
          error: result.data.description || `HTTP ${result.status}`,
        };
      }

      return {
        success: true,
        messageId: String(result.data.result?.message_id || 'unknown'),
      };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Network error contacting Telegram',
      };
    }
  }

  /**
   * Sends the automated message via Telegram Bot API sendMessage endpoint
   * to all configured recipients (Personal DM and/or Group Chat).
   */
  public async sendDailyAlert(
    overview: BullionOverview,
    options: { force?: boolean; dryRun?: boolean; news?: BullionNewsItem[] } = {}
  ): Promise<{
    success: boolean;
    status: 'sent' | 'skipped_duplicate' | 'failed' | 'dry_run';
    messageId?: string;
    deliveries?: Array<{
      recipientMasked: string;
      success: boolean;
      messageId?: string;
      error?: string;
    }>;
    error?: string;
    preview?: string;
  }> {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatIds = this.getTargetChatIds();

    if (!overview.hasData) {
      return {
        success: false,
        status: 'failed',
        error: 'Cannot dispatch Telegram alert: Bullion price data is missing or unavailable.',
      };
    }

    const messageBody = this.formatMessageBody(overview, options.news);

    if (options.dryRun) {
      console.log('[Telegram Notification] DRY RUN ONLY — Message was not sent:');
      console.log(`Target chats (${chatIds.length}): ${this.maskChatIds(chatIds)}`);
      console.log(messageBody);
      return {
        success: true,
        status: 'dry_run',
        preview: messageBody,
      };
    }

    if (!botToken || chatIds.length === 0) {
      return {
        success: false,
        status: 'failed',
        error:
          'Missing Telegram credentials. Ensure TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID (and optionally TELEGRAM_GROUP_CHAT_ID) are configured in environment variables.',
      };
    }

    const maskedRecipients = this.maskChatIds(chatIds);
    const todayKey = this.getTodayISTDateKey();

    // 1. Prevent duplicate sends for the same date unless force is specified
    if (!options.force && dispatchLogManager.hasDispatchedForDate(todayKey)) {
      const logEntry: DispatchLogEntry = {
        id: `skip_${Date.now()}`,
        dateKey: todayKey,
        dispatchedAt: new Date().toISOString(),
        channel: 'telegram',
        recipientMasked: maskedRecipients,
        status: 'skipped_duplicate',
        pricesSummary: {
          gold24k: overview.rates.gold_24k.price,
          gold22k: overview.rates.gold_22k.price,
          silver: overview.rates.silver.price,
        },
      };
      dispatchLogManager.saveLog(logEntry);

      return {
        success: true,
        status: 'skipped_duplicate',
        error: `An alert has already been successfully sent for today (${todayKey}). Use force=true to override.`,
        preview: messageBody,
      };
    }

    // 2. Dispatch to all configured chats (personal DM + group chat) in parallel
    const endpoint = `https://api.telegram.org/bot${botToken.trim()}/sendMessage`;

    const deliveries = await Promise.all(
      chatIds.map(async (targetChatId) => {
        const masked = this.maskChatId(targetChatId);
        const payload: TelegramSendMessagePayload = {
          chat_id: targetChatId,
          text: messageBody,
          parse_mode: 'Markdown',
          disable_web_page_preview: true,
        };

        try {
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
          });

          if (!response.ok) {
            let telegramError = `HTTP ${response.status}: ${response.statusText}`;
            try {
              const errData = (await response.json()) as TelegramApiResponse;
              if (errData.description) {
                telegramError = `Telegram API Error (${errData.error_code ?? response.status}): ${errData.description}`;
              }
            } catch {
              // Response body was not JSON
            }

            return {
              recipientMasked: masked,
              success: false,
              error: telegramError,
            };
          }

          const resData = (await response.json()) as TelegramApiResponse;
          const messageId = String(resData.result?.message_id || 'unknown');

          return {
            recipientMasked: masked,
            success: true,
            messageId,
          };
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Unknown network error';
          return {
            recipientMasked: masked,
            success: false,
            error: `Failed to contact Telegram Bot API: ${msg}`,
          };
        }
      })
    );

    const succeeded = deliveries.filter((d) => d.success);
    const failed = deliveries.filter((d) => !d.success);
    const combinedMessageIds = succeeded
      .map((d) => d.messageId)
      .filter(Boolean)
      .join(', ');

    const combinedErrors =
      failed.length > 0
        ? failed.map((d) => `[${d.recipientMasked}] ${d.error}`).join(' | ')
        : undefined;

    // 3. Record dispatch log
    const logEntry: DispatchLogEntry = {
      id: `${succeeded.length > 0 ? 'sent' : 'fail'}_${Date.now()}`,
      dateKey: todayKey,
      dispatchedAt: new Date().toISOString(),
      channel: 'telegram',
      recipientMasked: maskedRecipients,
      status: succeeded.length > 0 ? 'sent' : 'failed',
      messageId: combinedMessageIds || undefined,
      errorMessage: combinedErrors,
      pricesSummary: {
        gold24k: overview.rates.gold_24k.price,
        gold22k: overview.rates.gold_22k.price,
        silver: overview.rates.silver.price,
      },
    };
    dispatchLogManager.saveLog(logEntry);

    if (failed.length > 0) {
      return {
        success: false,
        status: succeeded.length > 0 ? 'sent' : 'failed',
        messageId: combinedMessageIds || undefined,
        deliveries,
        error: combinedErrors,
        preview: messageBody,
      };
    }

    return {
      success: true,
      status: 'sent',
      messageId: combinedMessageIds,
      deliveries,
      preview: messageBody,
    };
  }
}

export const telegramService = new TelegramNotificationService();
