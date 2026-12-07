import type { Logger } from '../config/logger';
import type { NotifierPort } from '../integrations/notifier/notifierPort';
import type { TelegramLinkService } from './telegramLinkService';

type TelegramWebhookServiceDeps = {
  links: Pick<TelegramLinkService, 'consume' | 'unlink' | 'getChatId'>;
  notifier: NotifierPort;
  logger: Pick<Logger, 'error'>;
};

// Only what we read from a Telegram update; everything is optional because the sender is not under our control.
type TelegramUpdate = {
  message?: { chat?: { id?: number | string; type?: string }; text?: string };
};

// "/start <token>" and "/stop", optionally addressed as /start@botname.
const COMMAND_PATTERN = /^\/(start|stop)(?:@\w+)?(?:\s+(\S+))?\s*$/;
const TEXT_MAX_LENGTH = 200;

const LINKED_MESSAGE = 'Listo, aquí te llegarán los avisos de tu agenda.';
const INVALID_LINK_MESSAGE = 'Este enlace no es válido o ya venció.';
const STOPPED_MESSAGE = 'Listo, ya no te mandaré avisos.';

const createTelegramWebhookService = ({ links, notifier, logger }: TelegramWebhookServiceDeps) => {
  // The answer is a courtesy: failing to send it must not make Telegram retry the update.
  const reply = async (chatId: string, text: string): Promise<void> => {
    try {
      await notifier.send(chatId, text);
    } catch (error) {
      logger.error({ errorName: error instanceof Error ? error.name : 'Unknown' }, 'Telegram reply failed');
    }
  };

  const handle = async ({ message }: TelegramUpdate): Promise<void> => {
    const { chat, text } = message ?? {};
    if (chat?.type !== 'private' || chat.id === undefined || !text || text.length > TEXT_MAX_LENGTH) return;
    const [, command, token] = COMMAND_PATTERN.exec(text) ?? [];
    const chatId = String(chat.id);
    if (command === 'start') {
      const linked = token !== undefined && (await links.consume(token, chatId));
      await reply(chatId, linked ? LINKED_MESSAGE : INVALID_LINK_MESSAGE);
    }
    if (command === 'stop' && (await links.getChatId()) === chatId) {
      await links.unlink('chat', { chatId });
      await reply(chatId, STOPPED_MESSAGE);
    }
  };

  return { handle };
};

type TelegramWebhookService = ReturnType<typeof createTelegramWebhookService>;

export { createTelegramWebhookService };
export type { TelegramUpdate, TelegramWebhookService };
