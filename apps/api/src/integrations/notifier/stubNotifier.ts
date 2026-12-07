import type { Logger } from '../../config/logger';
import type { NotifierButton, NotifierPort } from './notifierPort';

type SentNotice = { chatId: string; text: string; button?: NotifierButton };
type StubNotifier = NotifierPort & { sent: SentNotice[] };

const createStubNotifier = ({ logger }: { logger: Pick<Logger, 'info'> }): StubNotifier => {
  const sent: SentNotice[] = [];
  return {
    sent,
    send: async (chatId, text, { button } = {}) => {
      sent.push({ chatId, text, ...(button ? { button } : {}) });
      logger.info({ length: text.length }, 'Stub notifier: message not sent');
      return { ok: true };
    },
  };
};

export { createStubNotifier };
export type { SentNotice, StubNotifier };
