import type { Logger } from '../../config/logger';
import type { NotifierPort } from './notifierPort';

type TelegramNotifierDeps = {
  botToken: string;
  logger: Pick<Logger, 'error'>;
  // Injectable so tests never reach the network.
  fetchImpl?: typeof fetch;
};

const SEND_TIMEOUT_MS = 10_000;
const BLOCKED_STATUS = 403;

// Logs carry only the HTTP status or the error name: the URL holds the bot token and the body the chat id.
const createTelegramNotifier = ({ botToken, logger, fetchImpl = fetch }: TelegramNotifierDeps): NotifierPort => ({
  send: async (chatId, text, { button } = {}) => {
    try {
      const response = await fetchImpl(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          disable_web_page_preview: true,
          ...(button ? { reply_markup: { inline_keyboard: [[button]] } } : {}),
        }),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      if (response.ok) return { ok: true };
      logger.error({ status: response.status }, 'Telegram sendMessage failed');
      return { ok: false, reason: response.status === BLOCKED_STATUS ? 'blocked' : 'failed' };
    } catch (error) {
      logger.error({ errorName: error instanceof Error ? error.name : 'Unknown' }, 'Telegram sendMessage failed');
      return { ok: false, reason: 'failed' };
    }
  },
});

export { createTelegramNotifier };
