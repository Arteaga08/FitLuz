import { describe, expect, it } from 'vitest';
import { TelegramLink } from '../../src/models/TelegramLink';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { TEST_CHAT_ID, createReminderServicesForTest, linkTestChat } from '../helpers/reminderFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('telegram_webhook_service_test');

const LINKED = 'Listo, aquí te llegarán los avisos de tu agenda.';
const INVALID = 'Este enlace no es válido o ya venció.';
const STOPPED = 'Listo, ya no te mandaré avisos.';

const message = (text: string, chat: { id?: number; type?: string } = {}) => ({
  message: { chat: { id: Number(TEST_CHAT_ID), type: 'private', ...chat }, text },
});

const setup = async () => {
  const services = createReminderServicesForTest();
  const { url } = await services.telegramLinkService.createLink(TEST_ACTOR);
  return { ...services, token: new URL(url).searchParams.get('start')! };
};

describe('telegramWebhookService.handle', () => {
  it.each(['/start', '/start@test_consultorio_bot'])('links with %s <token> and answers once', async (command) => {
    const { telegramWebhookService, fake, token } = await setup();
    await telegramWebhookService.handle(message(`${command} ${token}`));
    expect(fake.sent).toEqual([{ chatId: TEST_CHAT_ID, text: LINKED }]);
    expect(await TelegramLink.countDocuments()).toBe(1);
  });

  it('gives one generic answer to a reused, unknown or missing token', async () => {
    const { telegramWebhookService, fake, token } = await setup();
    await telegramWebhookService.handle(message(`/start ${token}`));
    await telegramWebhookService.handle(message(`/start ${token}`));
    await telegramWebhookService.handle(message(`/start ${'f'.repeat(64)}`));
    await telegramWebhookService.handle(message('/start'));
    expect(fake.sent.map((sent) => sent.text)).toEqual([LINKED, INVALID, INVALID, INVALID]);
  });

  it('unlinks with /stop from the linked chat only', async () => {
    const { telegramWebhookService, fake } = createReminderServicesForTest();
    await linkTestChat();
    await telegramWebhookService.handle(message('/stop', { id: 111 }));
    expect(await TelegramLink.countDocuments()).toBe(1);
    expect(fake.sent).toEqual([]);
    await telegramWebhookService.handle(message('/stop'));
    expect(await TelegramLink.countDocuments()).toBe(0);
    expect(fake.sent).toEqual([{ chatId: TEST_CHAT_ID, text: STOPPED }]);
  });

  it.each([
    ['a group', message('/start x', { type: 'group' })],
    ['a channel', message('/start x', { type: 'channel' })],
    ['no message', {}],
    ['no text', { message: { chat: { id: 1, type: 'private' } } }],
    ['no chat', { message: { text: '/start x' } }],
    ['plain chat', message('hola')],
    ['a huge text', message(`/start ${'a'.repeat(5000)}`)],
  ])('ignores %s', async (_name, update) => {
    const { telegramWebhookService, fake } = createReminderServicesForTest();
    await telegramWebhookService.handle(update);
    expect(fake.sent).toEqual([]);
  });

  it('does not throw when the answer cannot be sent', async () => {
    const { telegramWebhookService, fake } = createReminderServicesForTest();
    fake.send = async () => Promise.reject(new Error('network'));
    await expect(telegramWebhookService.handle(message('/start'))).resolves.toBeUndefined();
  });
});
