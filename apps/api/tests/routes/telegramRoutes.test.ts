import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { TelegramLink } from '../../src/models/TelegramLink';
import { createTestUser } from '../helpers/authFixtures';
import { accessCookie } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('telegram_routes_test');

const SECRET = 'w'.repeat(32);
const BOT_TOKEN = '123456:route-test-token';
const CHAT_ID = 987654321;
const BASE = '/api/v1/telegram';
const TELEGRAM_VARS = { TELEGRAM_BOT_TOKEN: BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET: SECRET, TELEGRAM_BOT_USERNAME: 'test_consultorio_bot' };

// The real notifier is wired when Telegram is configured: no test may reach the network.
const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response('{}', { status: 200 }));
vi.stubGlobal('fetch', fetchMock);
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => fetchMock.mockClear());

const buildFor = (vars: Record<string, string>) => {
  const env = createTestEnv(vars);
  return { env, app: buildApp({ env, logger: createLogger(env), isDbReady: () => true }) };
};
const configured = buildFor(TELEGRAM_VARS);
const unconfigured = buildFor({});

const session = async () => accessCookie(configured.env, await createTestUser());
const webhook = (body: object, secret: string | null = SECRET, app = configured.app) => {
  const call = request(app).post(`${BASE}/webhook`);
  if (secret !== null) call.set('X-Telegram-Bot-Api-Secret-Token', secret);
  return call.send(body);
};
const message = (text: string) => ({ update_id: 1, message: { chat: { id: CHAT_ID, type: 'private' }, text } });
const replies = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).text);

describe('private Telegram routes', () => {
  it.each([
    ['get', ''],
    ['post', '/link'],
    ['delete', '/link'],
  ] as const)('%s %s requires a session', async (method, path) => {
    expect((await request(configured.app)[method](`${BASE}${path}`)).status).toBe(401);
  });

  it('says when it is not configured and refuses to create a link', async () => {
    const cookie = await session();
    const status = await request(unconfigured.app).get(BASE).set('Cookie', cookie);
    expect(status.body.data).toEqual({ configured: false, linked: false, linkedAt: null });
    expect(status.headers['cache-control']).toBe('no-store');
    const link = await request(unconfigured.app).post(`${BASE}/link`).set('Cookie', cookie);
    expect(link.status).toBe(409);
  });

  it('links end to end and unlinks, without ever exposing the chat id', async () => {
    const cookie = await session();
    const link = await request(configured.app).post(`${BASE}/link`).set('Cookie', cookie);
    expect(link.body.data.url).toMatch(/^https:\/\/t\.me\/test_consultorio_bot\?start=[a-f0-9]{64}$/);
    const token = new URL(link.body.data.url).searchParams.get('start')!;

    const hook = await webhook(message(`/start ${token}`));
    expect(hook.status).toBe(200);
    expect(hook.body).toEqual({ ok: true });
    expect(hook.headers['cache-control']).toBe('no-store');

    const linked = await request(configured.app).get(BASE).set('Cookie', cookie);
    expect(linked.body.data).toMatchObject({ configured: true, linked: true });
    expect(JSON.stringify(linked.body)).not.toContain(String(CHAT_ID));

    expect((await webhook(message(`/start ${token}`))).status).toBe(200);
    expect(replies()).toEqual(['Listo, aquí te llegarán los avisos de tu agenda.', 'Este enlace no es válido o ya venció.']);

    expect((await request(configured.app).delete(`${BASE}/link`).set('Cookie', cookie)).status).toBe(200);
    expect((await request(configured.app).get(BASE).set('Cookie', cookie)).body.data.linked).toBe(false);

    const logs = JSON.stringify(await AuditLog.find().lean());
    for (const secret of [token, String(CHAT_ID), BOT_TOKEN, SECRET]) expect(logs).not.toContain(secret);
  });
});

describe('POST /telegram/webhook', () => {
  it('answers the same 401 without the secret or with a wrong one, of any length', async () => {
    const answers = await Promise.all([null, 'x', 'z'.repeat(32), `${SECRET}x`].map((secret) => webhook(message('/start'), secret)));
    expect(answers.map((res) => res.status)).toEqual([401, 401, 401, 401]);
    expect(new Set(answers.map((res) => res.body.message)).size).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await TelegramLink.countDocuments()).toBe(0);
  });

  it('does not exist without configuration', async () => {
    expect((await webhook(message('/start'), SECRET, unconfigured.app)).status).toBe(404);
  });

  it.each([{}, { message: 'basura' }, { message: { text: 5 } }, { edited_message: { text: '/stop' } }])(
    'answers 200 to the useless update %o',
    async (update) => {
      const res = await webhook(update);
      expect(res.status).toBe(200);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('accepts an update bigger than the global 10 kb limit', async () => {
    expect((await webhook(message('a'.repeat(20_000)))).status).toBe(200);
  });

  it('is rate limited', async () => {
    const limited = buildFor({ ...TELEGRAM_VARS, RATE_LIMIT_ENABLED: 'true' });
    const statuses: number[] = [];
    for (let i = 0; i < 61; i += 1) statuses.push((await webhook({}, SECRET, limited.app)).status);
    expect(statuses.slice(0, 60).every((status) => status === 200)).toBe(true);
    expect(statuses[60]).toBe(429);
  });
});

describe('PATCH /settings reminder fields', () => {
  it('saves and returns the digest hour and the minutes of notice', async () => {
    const cookie = await session();
    const res = await request(configured.app)
      .patch('/api/v1/settings')
      .set('Cookie', cookie)
      .send({ dailyDigestHour: 8, appointmentLeadMinutes: 45 });
    expect(res.body.data).toMatchObject({ dailyDigestHour: 8, appointmentLeadMinutes: 45 });
  });
});

describe('webhook and the global limit', () => {
  // Telegram delivers every sender from the same addresses: its updates must not spend the budget of an IP.
  it('does not count the updates that carry the secret, and does count the others', async () => {
    const { app } = buildFor({ ...TELEGRAM_VARS, RATE_LIMIT_ENABLED: 'true' });
    for (let i = 0; i < 600; i += 1) await webhook(message('hola'), SECRET, app);
    expect((await request(app).get('/api/v1/me/settings')).status).toBe(401);
    for (let i = 0; i < 600; i += 1) await webhook(message('hola'), 'wrong', app);
    expect((await request(app).get('/api/v1/me/settings')).status).toBe(429);
  }, 60_000);
});
