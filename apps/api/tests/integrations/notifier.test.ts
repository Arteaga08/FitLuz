import { describe, expect, it, vi } from 'vitest';
import { createNotifier } from '../../src/integrations/notifier/createNotifier';
import { createStubNotifier } from '../../src/integrations/notifier/stubNotifier';
import { createTelegramNotifier } from '../../src/integrations/notifier/telegramNotifier';

const BOT_TOKEN = '123456:very-secret-bot-token';
const CHAT_ID = '987654321';
const BUTTON = { text: 'Enviar recordatorio', url: 'https://wa.me/525512345678?text=Hola' };

const createSpyLogger = () => ({ error: vi.fn(), info: vi.fn(), warn: vi.fn() });
const loggedText = (logger: ReturnType<typeof createSpyLogger>) =>
  JSON.stringify([logger.error.mock.calls, logger.info.mock.calls, logger.warn.mock.calls]);

const setup = (fetchImpl: typeof fetch) => {
  const logger = createSpyLogger();
  return { logger, notifier: createTelegramNotifier({ botToken: BOT_TOKEN, logger, fetchImpl }) };
};
const respond = (status: number) => vi.fn<typeof fetch>(async () => new Response('{}', { status }));

describe('telegramNotifier', () => {
  it('posts to sendMessage with the text, no preview and one URL button', async () => {
    const fetchImpl = respond(200);
    const { notifier } = setup(fetchImpl);
    expect(await notifier.send(CHAT_ID, 'Hola', { button: BUTTON })).toEqual({ ok: true });
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`);
    expect(init?.method).toBe('POST');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(String(init?.body))).toEqual({
      chat_id: CHAT_ID,
      text: 'Hola',
      disable_web_page_preview: true,
      reply_markup: { inline_keyboard: [[BUTTON]] },
    });
  });

  it('sends no keyboard without a button', async () => {
    const fetchImpl = respond(200);
    await setup(fetchImpl).notifier.send(CHAT_ID, 'Hola');
    expect(JSON.parse(String(fetchImpl.mock.calls[0]![1]?.body))).not.toHaveProperty('reply_markup');
  });

  it.each<[number, string]>([
    [403, 'blocked'],
    [429, 'failed'],
    [500, 'failed'],
  ])('answers %i as %s and logs only the status', async (status, reason) => {
    const { notifier, logger } = setup(respond(status));
    expect(await notifier.send(CHAT_ID, 'Hola', { button: BUTTON })).toEqual({ ok: false, reason });
    expect(loggedText(logger)).toContain(String(status));
    expect(loggedText(logger)).not.toContain(BOT_TOKEN);
    expect(loggedText(logger)).not.toContain(CHAT_ID);
  });

  it.each(['TypeError', 'TimeoutError'])('treats a %s as failed without logging the request', async (name) => {
    const error = Object.assign(new Error(`fetch https://api.telegram.org/bot${BOT_TOKEN} ${CHAT_ID}`), { name });
    const { notifier, logger } = setup(vi.fn<typeof fetch>(async () => Promise.reject(error)));
    expect(await notifier.send(CHAT_ID, 'Hola')).toEqual({ ok: false, reason: 'failed' });
    expect(loggedText(logger)).toContain(name);
    expect(loggedText(logger)).not.toContain(BOT_TOKEN);
    expect(loggedText(logger)).not.toContain(CHAT_ID);
  });
});

describe('stubNotifier', () => {
  it('keeps the messages in memory and logs only their length', async () => {
    const logger = createSpyLogger();
    const stub = createStubNotifier({ logger });
    expect(await stub.send(CHAT_ID, 'Hola')).toEqual({ ok: true });
    expect(stub.sent).toEqual([{ chatId: CHAT_ID, text: 'Hola' }]);
    expect(loggedText(logger)).toContain('4');
    expect(loggedText(logger)).not.toContain('Hola');
    expect(loggedText(logger)).not.toContain(CHAT_ID);
  });
});

describe('createNotifier', () => {
  it('is the stub without Telegram and the real one with it', () => {
    const logger = createSpyLogger();
    expect(createNotifier({ env: { telegram: null }, logger })).toHaveProperty('sent');
    const telegram = { botToken: BOT_TOKEN, webhookSecret: 'w'.repeat(32), botUsername: 'mi_bot' };
    expect(createNotifier({ env: { telegram }, logger })).not.toHaveProperty('sent');
  });
});
