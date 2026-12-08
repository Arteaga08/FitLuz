import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { TelegramLink } from '../../src/models/TelegramLink';
import { TelegramLinkToken } from '../../src/models/TelegramLinkToken';
import { hashToken } from '../../src/utils/tokenHash';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { TEST_CHAT_ID, createReminderServicesForTest } from '../helpers/reminderFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('telegram_link_service_test');

const tokenOf = (url: string) => new URL(url).searchParams.get('start')!;
const newToken = async (services = createReminderServicesForTest()) =>
  tokenOf((await services.telegramLinkService.createLink(TEST_ACTOR)).url);

describe('telegramLinkService.createLink', () => {
  it('answers 409 and stores nothing without configuration', async () => {
    const { telegramLinkService } = createReminderServicesForTest({ configured: false });
    await expect(telegramLinkService.createLink(TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Los avisos por Telegram no están configurados todavía.',
    });
    expect(await TelegramLinkToken.countDocuments()).toBe(0);
  });

  it('returns a t.me link that lasts 10 minutes and stores only the hash', async () => {
    const now = new Date('2026-12-07T12:00:00Z');
    const { telegramLinkService } = createReminderServicesForTest({ now: () => now });
    const link = await telegramLinkService.createLink(TEST_ACTOR);
    expect(link.url).toMatch(/^https:\/\/t\.me\/test_consultorio_bot\?start=[a-f0-9]{64}$/);
    expect(link.expiresAt).toBe('2026-12-07T12:10:00.000Z');
    const stored = await TelegramLinkToken.findOne().lean();
    expect(stored?.tokenHash).toBe(hashToken(tokenOf(link.url)));
    expect(JSON.stringify(stored)).not.toContain(tokenOf(link.url));
  });

  it('replaces the previous token', async () => {
    const services = createReminderServicesForTest();
    const first = await newToken(services);
    const second = await newToken(services);
    expect(await services.telegramLinkService.consume(first, TEST_CHAT_ID)).toBe(false);
    expect(await services.telegramLinkService.consume(second, TEST_CHAT_ID)).toBe(true);
  });
});

describe('telegramLinkService.consume', () => {
  it('links the chat once', async () => {
    const services = createReminderServicesForTest();
    const token = await newToken(services);
    expect(await services.telegramLinkService.consume(token, TEST_CHAT_ID)).toBe(true);
    expect(await services.telegramLinkService.consume(token, '111')).toBe(false);
    expect(await services.telegramLinkService.getChatId()).toBe(TEST_CHAT_ID);
  });

  it('lets only one of two simultaneous uses win', async () => {
    const services = createReminderServicesForTest();
    const token = await newToken(services);
    const results = await Promise.all([
      services.telegramLinkService.consume(token, '111'),
      services.telegramLinkService.consume(token, '222'),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await TelegramLink.countDocuments()).toBe(1);
  });

  it('refuses an expired, malformed or unknown token', async () => {
    let now = new Date('2026-12-07T12:00:00Z');
    const services = createReminderServicesForTest({ now: () => now });
    const token = await newToken(services);
    expect(await services.telegramLinkService.consume('x', TEST_CHAT_ID)).toBe(false);
    expect(await services.telegramLinkService.consume('f'.repeat(64), TEST_CHAT_ID)).toBe(false);
    now = new Date('2026-12-07T12:10:01Z');
    expect(await services.telegramLinkService.consume(token, TEST_CHAT_ID)).toBe(false);
    expect(await TelegramLink.countDocuments()).toBe(0);
  });

  it('never replaces a linked chat: it has to be unlinked first', async () => {
    const services = createReminderServicesForTest();
    await services.telegramLinkService.consume(await newToken(services), '111');
    expect(await services.telegramLinkService.consume(await newToken(services), '222')).toBe(false);
    expect(await services.telegramLinkService.getChatId()).toBe('111');
    expect(await TelegramLink.countDocuments()).toBe(1);
  });

  it('lets the linked chat link again', async () => {
    const services = createReminderServicesForTest();
    await services.telegramLinkService.consume(await newToken(services), '111');
    expect(await services.telegramLinkService.consume(await newToken(services), '111')).toBe(true);
  });
});

describe('telegramLinkService status, unlink and audit', () => {
  it('reports the state without the chat id', async () => {
    const services = createReminderServicesForTest();
    expect(await services.telegramLinkService.status()).toEqual({ configured: true, linked: false, linkedAt: null });
    await services.telegramLinkService.consume(await newToken(services), TEST_CHAT_ID);
    const status = await services.telegramLinkService.status();
    expect(status).toMatchObject({ configured: true, linked: true });
    expect(status.linkedAt).toEqual(expect.any(String));
    expect(JSON.stringify(status)).not.toContain(TEST_CHAT_ID);
    expect(await createReminderServicesForTest({ configured: false }).telegramLinkService.status()).toMatchObject({ configured: false });
  });

  it('unlinks idempotently, and only the chat that asked when one is given', async () => {
    const services = createReminderServicesForTest();
    await services.telegramLinkService.consume(await newToken(services), TEST_CHAT_ID);
    await services.telegramLinkService.unlink('blocked', { chatId: '111' });
    expect(await TelegramLink.countDocuments()).toBe(1);
    await services.telegramLinkService.unlink('user', { actor: TEST_ACTOR });
    await services.telegramLinkService.unlink('user', { actor: TEST_ACTOR });
    expect(await TelegramLink.countDocuments()).toBe(0);
    expect(await AuditLog.countDocuments({ action: 'telegram.unlinked' })).toBe(1);
  });

  it.each(['user', 'chat'] as const)('kills the pending link when unlinked by %s', async (by) => {
    const services = createReminderServicesForTest();
    const token = await newToken(services);
    await services.telegramLinkService.unlink(by);
    expect(await services.telegramLinkService.consume(token, TEST_CHAT_ID)).toBe(false);
  });

  // The old chat blocking the bot must not cancel the QR she just generated for a new one.
  it('keeps the pending link when the old chat blocked the bot', async () => {
    const services = createReminderServicesForTest();
    await services.telegramLinkService.consume(await newToken(services), '111');
    const token = await newToken(services);
    await services.telegramLinkService.unlink('blocked', { chatId: '111' });
    expect(await services.telegramLinkService.consume(token, '222')).toBe(true);
  });

  it('audits without the chat id or the token', async () => {
    const services = createReminderServicesForTest();
    const token = await newToken(services);
    await services.telegramLinkService.consume(token, TEST_CHAT_ID);
    await services.telegramLinkService.unlink('chat', { chatId: TEST_CHAT_ID });
    const logs = await AuditLog.find().sort({ createdAt: 1, _id: 1 }).lean();
    expect(logs.map((log) => log.action)).toEqual(['telegram.link_generated', 'telegram.linked', 'telegram.unlinked']);
    expect(logs[2]).toMatchObject({ module: 'telegram', after: { by: 'chat' } });
    const dump = JSON.stringify(logs);
    expect(dump).not.toContain(TEST_CHAT_ID);
    expect(dump).not.toContain(token);
    expect(dump).not.toContain(hashToken(token));
  });
});
