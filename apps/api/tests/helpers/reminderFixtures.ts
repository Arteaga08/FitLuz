import type { NotifierPort, SendResult } from '../../src/integrations/notifier/notifierPort';
import type { SentNotice } from '../../src/integrations/notifier/stubNotifier';
import { TelegramLink } from '../../src/models/TelegramLink';
import { createTestAppointment } from './calendarFixtures';

const TEST_CHAT_ID = '987654321';

// Records every attempt. `results` are consumed in order; once empty, every send succeeds.
const createFakeNotifier = (results: SendResult[] = []) => {
  const sent: SentNotice[] = [];
  const notifier: NotifierPort = {
    send: async (chatId, text, { button } = {}) => {
      sent.push({ chatId, text, ...(button ? { button } : {}) });
      return results.shift() ?? { ok: true };
    },
  };
  return { ...notifier, sent, results };
};

const linkTestChat = async (chatId: string = TEST_CHAT_ID): Promise<void> => {
  await TelegramLink.create({ chatId, linkedAt: new Date() });
};

const createTestAppointmentAt = (patientId: string, startAt: Date, overrides: Parameters<typeof createTestAppointment>[1] = {}) =>
  createTestAppointment(patientId, { ...overrides, startAt: startAt.toISOString() });

export { TEST_CHAT_ID, createFakeNotifier, createTestAppointmentAt, linkTestChat };
