import type { NotifierPort, SendResult } from '../../src/integrations/notifier/notifierPort';
import type { SentNotice } from '../../src/integrations/notifier/stubNotifier';
import { TelegramLink } from '../../src/models/TelegramLink';
import { createDailyDigest } from '../../src/services/dailyDigest';
import { createReminderJob } from '../../src/services/reminderJob';
import { createTelegramLinkService } from '../../src/services/telegramLinkService';
import { createTelegramWebhookService } from '../../src/services/telegramWebhookService';
import { createWhatsappLinkService } from '../../src/services/whatsappLinkService';
import { createTestAppointment } from './calendarFixtures';
import { createSilentLogger, createTestAudit } from './patientFixtures';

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

const TEST_TELEGRAM = { botToken: '123456:test-token', webhookSecret: 'w'.repeat(32), botUsername: 'test_consultorio_bot' };

type ReminderTestOptions = { now?: () => Date; results?: SendResult[]; configured?: boolean };

// The reminder services wired like the container does it, with the fake notifier.
const createReminderServicesForTest = ({ now, results, configured = true }: ReminderTestOptions = {}) => {
  const audit = createTestAudit();
  const logger = createSilentLogger();
  const fake = createFakeNotifier(results);
  const telegramLinkService = createTelegramLinkService({ audit, telegram: configured ? TEST_TELEGRAM : null, ...(now ? { now } : {}) });
  const telegramWebhookService = createTelegramWebhookService({ links: telegramLinkService, notifier: fake, logger });
  const reminderJob = createReminderJob({ links: telegramLinkService, notifier: fake, logger });
  const dailyDigest = createDailyDigest({ links: telegramLinkService, notifier: fake });
  const whatsappLinkService = createWhatsappLinkService({ audit });
  return { logger, fake, telegramLinkService, telegramWebhookService, reminderJob, dailyDigest, whatsappLinkService };
};

const linkTestChat = async (chatId: string = TEST_CHAT_ID): Promise<void> => {
  await TelegramLink.create({ chatId, linkedAt: new Date() });
};

const createTestAppointmentAt = (patientId: string, startAt: Date, overrides: Parameters<typeof createTestAppointment>[1] = {}) =>
  createTestAppointment(patientId, { ...overrides, startAt: startAt.toISOString() });

export { TEST_CHAT_ID, TEST_TELEGRAM, createFakeNotifier, createReminderServicesForTest, createTestAppointmentAt, linkTestChat };
