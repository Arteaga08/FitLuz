import { Router } from 'express';
import { generate } from 'otplib';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { createAuthServices } from '../../src/config/container';
import { AuditLog } from '../../src/models/AuditLog';
import { User } from '../../src/models/User';
import { createAuthRouter } from '../../src/routes/authRoutes';
import { TEST_EMAIL, TEST_PASSWORD, createTestUser, createTestUserWithTwoFactor } from '../helpers/authFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('auth_routes_test');

const env = createTestEnv();
const logger = createLogger(env);
const BASE = '/api/v1/auth';

const PROXY_SHARED_SECRET = 'test-proxy-secret-0123456789-abcdefghij-uvwxyz0123';

const buildAuthApp = (options: { rateLimit?: boolean } = {}) => {
  const appEnv = options.rateLimit ? createTestEnv({ RATE_LIMIT_ENABLED: 'true', PROXY_SHARED_SECRET }) : env;
  const services = createAuthServices({ env: appEnv, logger });
  const apiRouter = Router();
  apiRouter.use('/auth', createAuthRouter({ authService: services.authService, env: appEnv }));
  const app = buildApp({ env: appEnv, logger, isDbReady: () => true, apiRouter });
  return { app, services };
};

type CookieJar = Record<string, string>;

const readCookies = (res: request.Response): CookieJar => {
  const jar: CookieJar = {};
  for (const line of (res.headers['set-cookie'] ?? []) as unknown as string[]) {
    const [pair = ''] = line.split(';');
    const [name = '', ...rest] = pair.split('=');
    jar[name] = rest.join('=');
  }
  return jar;
};

const cookieHeader = (jar: CookieJar): string =>
  Object.entries(jar)
    .filter(([, value]) => value !== '')
    .map(([name, value]) => `${name}=${value}`)
    .join('; ');

const setCookieLine = (res: request.Response, name: string): string | undefined =>
  ((res.headers['set-cookie'] ?? []) as unknown as string[]).find((line) => line.startsWith(`${name}=`));

// The clock is frozen (Date only) so TOTP steps are deterministic. Every sign-in jumps one minute
// ahead because a code can be used only once.
const jumpTime = (seconds: number): void => {
  vi.setSystemTime(Date.now() + seconds * 1000);
};

const signIn = async (app: ReturnType<typeof buildAuthApp>['app'], secret: string): Promise<CookieJar> => {
  jumpTime(60);
  const login = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
  expect(login.status).toBe(200);
  const verify = await request(app)
    .post(`${BASE}/2fa/verify`)
    .set('Cookie', cookieHeader(readCookies(login)))
    .send({ code: await generate({ secret }) });
  expect(verify.status).toBe(200);
  return { ...readCookies(login), ...readCookies(verify) };
};

const freezeClock = (): void => {
  vi.useFakeTimers({ toFake: ['Date'] });
};

afterEach(() => {
  vi.useRealTimers();
});

describe('GET /auth/me', () => {
  it('requires a session', async () => {
    const { app } = buildAuthApp();
    const res = await request(app).get(`${BASE}/me`);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ status: 'error', message: 'Inicia sesión para continuar.' });
  });

  it('is mounted by the default api router', async () => {
    const app = buildApp({ env, logger, isDbReady: () => true });
    expect((await request(app).get(`${BASE}/me`)).status).toBe(401);
  });
});

describe('first access: login, setup, enable', () => {
  it('walks a new account to its first session without ever skipping the second factor', async () => {
    freezeClock();
    await createTestUser();
    const { app } = buildAuthApp();

    const login = await request(app).post(`${BASE}/login`).send({ email: 'Ana@Example.com', password: TEST_PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body.data).toEqual({ next: 'setup' });
    const challenge = setCookieLine(login, 'challenge_token') ?? '';
    expect(challenge).toMatch(/HttpOnly/i);
    expect(challenge).toMatch(/SameSite=Strict/i);
    expect(challenge).toMatch(/Path=\/api\/v1\/auth/);
    expect(setCookieLine(login, 'access_token')).toBeUndefined();
    let jar = readCookies(login);

    // The challenge alone is not a session.
    expect((await request(app).get(`${BASE}/me`).set('Cookie', cookieHeader(jar))).status).toBe(401);

    const setup = await request(app).post(`${BASE}/2fa/setup`).set('Cookie', cookieHeader(jar));
    expect(setup.status).toBe(200);
    expect(setup.headers['cache-control']).toMatch(/no-store/);
    expect(setup.body.data.otpauthUrl).toMatch(/^otpauth:\/\/totp\//);
    const secret = setup.body.data.secret as string;

    const wrong = await request(app).post(`${BASE}/2fa/enable`).set('Cookie', cookieHeader(jar)).send({ code: '000000' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.message).toBe('Ese código no es correcto. Escribe el que muestra tu app en este momento.');

    const enable = await request(app)
      .post(`${BASE}/2fa/enable`)
      .set('Cookie', cookieHeader(jar))
      .send({ code: await generate({ secret }) });
    expect(enable.status).toBe(200);
    expect(setCookieLine(enable, 'access_token')).toMatch(/Max-Age=900/);
    expect(setCookieLine(enable, 'refresh_token')).toMatch(/Path=\/api\/v1\/auth/);
    jar = { ...jar, ...readCookies(enable) };

    const me = await request(app).get(`${BASE}/me`).set('Cookie', cookieHeader(jar));
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({ email: TEST_EMAIL, twoFactorEnabled: true });
    expect(typeof me.body.data.id).toBe('string');
  });

  it('does not let a challenge be used for the wrong step', async () => {
    freezeClock();
    const { secret } = await createTestUserWithTwoFactor(env);
    const { app } = buildAuthApp();
    const verifyLogin = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
    expect(verifyLogin.body.data).toEqual({ next: 'verify' });
    // A "verify" challenge cannot start an enrollment.
    const setup = await request(app).post(`${BASE}/2fa/setup`).set('Cookie', cookieHeader(readCookies(verifyLogin)));
    expect(setup.status).toBe(401);
    expect(secret).toBeDefined();

    await User.deleteMany({});
    await createTestUser();
    const enrollLogin = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
    // An "enroll" challenge cannot open a session through the login code step.
    const verify = await request(app)
      .post(`${BASE}/2fa/verify`)
      .set('Cookie', cookieHeader(readCookies(enrollLogin)))
      .send({ code: '123456' });
    expect(verify.status).toBe(401);
  });
});

describe('returning login', () => {
  it('asks for the code and rejects a code that was already used', async () => {
    freezeClock();
    const { secret } = await createTestUserWithTwoFactor(env);
    const { app } = buildAuthApp();
    jumpTime(60);
    const code = await generate({ secret });

    const login = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
    expect(login.body.data).toEqual({ next: 'verify' });
    const verify = await request(app).post(`${BASE}/2fa/verify`).set('Cookie', cookieHeader(readCookies(login))).send({ code });
    expect(verify.status).toBe(200);
    expect(setCookieLine(verify, 'challenge_token')).toMatch(/Expires=Thu, 01 Jan 1970/);

    const again = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
    const replay = await request(app).post(`${BASE}/2fa/verify`).set('Cookie', cookieHeader(readCookies(again))).send({ code });
    expect(replay.status).toBe(401);

    jumpTime(60);
    const fresh = await request(app)
      .post(`${BASE}/2fa/verify`)
      .set('Cookie', cookieHeader(readCookies(again)))
      .send({ code: await generate({ secret }) });
    expect(fresh.status).toBe(200);
  });

  it('answers the same message for an unknown email and a wrong password, and audits without personal data', async () => {
    await createTestUser();
    const { app } = buildAuthApp();
    const unknown = await request(app).post(`${BASE}/login`).send({ email: 'nadie@example.com', password: TEST_PASSWORD });
    const wrong = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: 'Otra-Clave#1234' });
    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(unknown.body.message).toBe('Correo o contraseña incorrectos.');

    const entries = await AuditLog.find({ action: 'auth.login_failed' }).lean();
    expect(entries).toHaveLength(2);
    const serialized = JSON.stringify(entries);
    expect(serialized).not.toContain(TEST_EMAIL);
    expect(serialized).not.toContain('nadie@example.com');
    expect(serialized).not.toContain(TEST_PASSWORD);
  });

  it('validates the body in plain Spanish', async () => {
    const { app } = buildAuthApp();
    const res = await request(app).post(`${BASE}/login`).send({ email: 'no-es-correo', password: 'x' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Ese correo no parece válido.');
  });
});

describe('refresh and logout', () => {
  it('rotates the refresh token and treats a replay of the old one as a theft', async () => {
    freezeClock();
    const { secret } = await createTestUserWithTwoFactor(env);
    const { app } = buildAuthApp();
    const jar = await signIn(app, secret);

    const refreshed = await request(app).post(`${BASE}/refresh`).set('Cookie', cookieHeader(jar));
    expect(refreshed.status).toBe(200);
    const next = { ...jar, ...readCookies(refreshed) };
    expect(next.refresh_token).not.toBe(jar.refresh_token);
    expect((await request(app).get(`${BASE}/me`).set('Cookie', cookieHeader(next))).status).toBe(200);

    const replay = await request(app).post(`${BASE}/refresh`).set('Cookie', `refresh_token=${jar.refresh_token}`);
    expect(replay.status).toBe(401);
    expect(setCookieLine(replay, 'refresh_token')).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(replay.body.message).toBe('Tu sesión venció. Inicia sesión de nuevo.');

    // The theft killed the legitimate successor too.
    const afterTheft = await request(app).post(`${BASE}/refresh`).set('Cookie', `refresh_token=${next.refresh_token}`);
    expect(afterTheft.status).toBe(401);
    expect(await AuditLog.countDocuments({ action: 'auth.refresh_reuse_detected' })).toBe(1);
  });

  it('answers 401 and clears the cookies when there is no refresh cookie', async () => {
    const { app } = buildAuthApp();
    const res = await request(app).post(`${BASE}/refresh`);
    expect(res.status).toBe(401);
    expect(setCookieLine(res, 'access_token')).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it('logs out: the refresh token stops working and the cookies are cleared', async () => {
    freezeClock();
    const { secret } = await createTestUserWithTwoFactor(env);
    const { app } = buildAuthApp();
    const jar = await signIn(app, secret);

    const logout = await request(app).post(`${BASE}/logout`).set('Cookie', cookieHeader(jar));
    expect(logout.status).toBe(200);
    expect(setCookieLine(logout, 'access_token')).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(setCookieLine(logout, 'refresh_token')).toMatch(/Expires=Thu, 01 Jan 1970/);

    const refresh = await request(app).post(`${BASE}/refresh`).set('Cookie', `refresh_token=${jar.refresh_token}`);
    expect(refresh.status).toBe(401);
  });

  it('answers 200 to a logout without any session', async () => {
    const { app } = buildAuthApp();
    expect((await request(app).post(`${BASE}/logout`)).status).toBe(200);
  });

  it('kills access and refresh as soon as the session version moves (what reset-password and reset-2fa do)', async () => {
    freezeClock();
    const { user, secret } = await createTestUserWithTwoFactor(env);
    const { app, services } = buildAuthApp();
    const jar = await signIn(app, secret);
    expect((await request(app).get(`${BASE}/me`).set('Cookie', cookieHeader(jar))).status).toBe(200);

    await User.updateOne({ _id: user._id }, { $inc: { sessionVersion: 1 } });
    expect(services.authService).toBeDefined();

    expect((await request(app).get(`${BASE}/me`).set('Cookie', cookieHeader(jar))).status).toBe(401);
  });
});

describe('login lockout', () => {
  it('blocks the sixth failed attempt of an IP and never counts successful steps', async () => {
    await createTestUser();
    const { app } = buildAuthApp({ rateLimit: true });
    for (let i = 0; i < 6; i += 1) {
      const ok = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
      expect(ok.status).toBe(200);
    }
    for (let i = 0; i < 5; i += 1) {
      const bad = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: 'Otra-Clave#1234' });
      expect(bad.status).toBe(401);
    }
    const blocked = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: 'Otra-Clave#1234' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toMatch(/Demasiados intentos/);
    const correctButBlocked = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
    expect(correctButBlocked.status).toBe(429);
  });

  it('shares one counter between login and the code step', async () => {
    await createTestUserWithTwoFactor(env);
    const { app } = buildAuthApp({ rateLimit: true });
    const login = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
    const cookies = cookieHeader(readCookies(login));
    for (let i = 0; i < 5; i += 1) {
      const bad = await request(app).post(`${BASE}/2fa/verify`).set('Cookie', cookies).send({ code: '000000' });
      expect(bad.status).toBe(401);
    }
    const blocked = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
    expect(blocked.status).toBe(429);
  });
});

describe('after an operator reset', () => {
  it('reset-2fa kills the old session and the next login goes back to setup', async () => {
    freezeClock();
    const { secret } = await createTestUserWithTwoFactor(env);
    const { app, services } = buildAuthApp();
    const jar = await signIn(app, secret);

    await services.adminAccountService.resetTwoFactor({ email: TEST_EMAIL });

    expect((await request(app).get(`${BASE}/me`).set('Cookie', cookieHeader(jar))).status).toBe(401);
    const refresh = await request(app).post(`${BASE}/refresh`).set('Cookie', `refresh_token=${jar.refresh_token}`);
    expect(refresh.status).toBe(401);

    const login = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
    expect(login.body.data).toEqual({ next: 'setup' });
    expect(await AuditLog.countDocuments({ action: 'auth.2fa_reset' })).toBe(1);
  });

  it('reset-password kills the old session; only the new password works afterwards', async () => {
    freezeClock();
    const { secret } = await createTestUserWithTwoFactor(env);
    const { app, services } = buildAuthApp();
    const jar = await signIn(app, secret);

    await services.adminAccountService.resetPassword({ email: TEST_EMAIL, password: 'Nueva-Clave#2027' });

    expect((await request(app).get(`${BASE}/me`).set('Cookie', cookieHeader(jar))).status).toBe(401);
    const oldPassword = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
    expect(oldPassword.status).toBe(401);
    const newPassword = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: 'Nueva-Clave#2027' });
    expect(newPassword.status).toBe(200);
    expect(newPassword.body.data).toEqual({ next: 'verify' });
    expect(readCookies(newPassword).challenge_token).not.toBe('');
  });
});

describe('login attempts per account', () => {
  const attempt = (app: ReturnType<typeof buildAuthApp>['app'], email: string, ip: string) =>
    request(app)
      .post(`${BASE}/login`)
      .set('x-fitluz-client-ip', ip)
      .set('x-fitluz-proxy-secret', PROXY_SHARED_SECRET)
      .send({ email, password: 'wrong-password-123' });

  it('does not give a new allowance for a made-up X-Forwarded-For', async () => {
    const { app } = buildAuthApp({ rateLimit: true });
    const forged = (index: number) =>
      request(app)
        .post(`${BASE}/login`)
        .set('X-Forwarded-For', `10.0.2.${index}`)
        .send({ email: `persona${index}@example.com`, password: 'wrong-password-123' });
    for (let index = 0; index < 5; index += 1) expect((await forged(index)).status).toBe(401);
    expect((await forged(5)).status).toBe(429);
  });

  it('stops after 10 failures for the same email, whatever the IP', async () => {
    const { app } = buildAuthApp({ rateLimit: true });
    for (let index = 0; index < 10; index += 1) {
      expect((await attempt(app, TEST_EMAIL, `10.0.0.${index}`)).status).toBe(401);
    }
    expect((await attempt(app, TEST_EMAIL.toUpperCase(), '10.0.1.1')).status).toBe(429);
    expect((await attempt(app, 'otra@example.com', '10.0.1.2')).status).toBe(401);
  });
});

describe('per account cap on 2FA codes', () => {
  it('answers 429 on the 11th wrong code, with the IP limiter out of the way', async () => {
    await createTestUserWithTwoFactor(env);
    const { app } = buildAuthApp();
    const login = await request(app).post(`${BASE}/login`).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
    const verify = () =>
      request(app).post(`${BASE}/2fa/verify`).set('Cookie', cookieHeader(readCookies(login))).send({ code: '000000' });

    const statuses: number[] = [];
    for (let index = 0; index < 11; index += 1) statuses.push((await verify()).status);

    // 000000 can be the real code once in a million runs.
    expect(statuses).toEqual([...Array<number>(10).fill(401), 429]);
  });
});
