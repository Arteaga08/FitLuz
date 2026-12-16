import { generate } from 'otplib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RefreshToken } from '../../src/models/RefreshToken';
import { User } from '../../src/models/User';
import { createAuthService } from '../../src/services/authService';
import { createJwtService } from '../../src/services/jwtService';
import { createSessionService } from '../../src/services/sessionService';
import { createTotpService } from '../../src/services/totpService';
import { AppError } from '../../src/utils/AppError';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { TEST_EMAIL, TEST_PASSWORD, createTestUser, createTestUserWithTwoFactor } from '../helpers/authFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('auth_service_test');

const env = createTestEnv();
const audit = { record: vi.fn().mockResolvedValue(undefined) };
const jwt = createJwtService({ env });
const sessions = createSessionService({ audit });
const totp = createTotpService({ cipher: createFieldCipher(env.encryptionKey, 'totp'), issuer: env.appName, audit });
const auth = createAuthService({ jwt, sessions, totp, audit });

beforeEach(() => {
  audit.record.mockClear();
});

describe('login', () => {
  it('answers the same generic error for an unknown email and a wrong password, and audits both', async () => {
    await createTestUser();
    const unknown = await auth.login({ email: 'nadie@example.com', password: TEST_PASSWORD, ip: '1.2.3.4' }).catch((e: unknown) => e);
    const wrong = await auth.login({ email: TEST_EMAIL, password: 'Otra-Clave#1234', ip: '1.2.3.4' }).catch((e: unknown) => e);
    expect(unknown).toBeInstanceOf(AppError);
    expect(unknown).toMatchObject({ statusCode: 401, message: 'Correo o contraseña incorrectos.' });
    expect(wrong).toMatchObject({ statusCode: 401, message: 'Correo o contraseña incorrectos.' });
    expect(audit.record).toHaveBeenCalledTimes(2);
    expect(audit.record).toHaveBeenCalledWith({ actorType: 'system', action: 'auth.login_failed', module: 'auth', ip: '1.2.3.4' });
  });

  it('sends a user without a second factor to setup with an enroll challenge', async () => {
    const user = await createTestUser();
    const result = await auth.login({ email: '  ANA@Example.com ', password: TEST_PASSWORD, ip: '1.2.3.4' });
    expect(result.next).toBe('setup');
    expect(jwt.verifyChallenge(result.challengeToken, '2fa_enroll').userId).toBe(user.id);
    expect(() => jwt.verifyChallenge(result.challengeToken, '2fa_challenge')).toThrow(AppError);
  });

  it('asks for the code when the second factor is active', async () => {
    const { user } = await createTestUserWithTwoFactor(env);
    const result = await auth.login({ email: TEST_EMAIL, password: TEST_PASSWORD, ip: '1.2.3.4' });
    expect(result.next).toBe('verify');
    expect(jwt.verifyChallenge(result.challengeToken, '2fa_challenge').userId).toBe(user.id);
  });

  it('does not open a session or audit a success at the password step', async () => {
    await createTestUser();
    await auth.login({ email: TEST_EMAIL, password: TEST_PASSWORD, ip: '1.2.3.4' });
    expect(await RefreshToken.countDocuments()).toBe(0);
    expect(audit.record).not.toHaveBeenCalled();
  });
});

describe('verifyTwoFactor', () => {
  it('opens a full session with a valid code and audits the login', async () => {
    const { user, secret } = await createTestUserWithTwoFactor(env);
    const session = await auth.verifyTwoFactor(user.id, await generate({ secret }), { ip: '1.2.3.4' });
    expect(jwt.verifyAccess(session.accessToken)).toEqual({ userId: user.id, sessionVersion: 0 });
    expect(session.refresh.token).toMatch(/^[0-9a-f]{64}$/);
    expect(audit.record).toHaveBeenCalledWith({
      actorType: 'user',
      actorId: user.id,
      action: 'auth.login_succeeded',
      module: 'auth',
      targetId: user.id,
      ip: '1.2.3.4',
    });
  });

  it('opens nothing with a wrong code', async () => {
    const { user } = await createTestUserWithTwoFactor(env);
    await expect(auth.verifyTwoFactor(user.id, '000000', {})).rejects.toMatchObject({ statusCode: 401 });
    expect(await RefreshToken.countDocuments()).toBe(0);
  });
});

describe('two-factor enrollment', () => {
  it('sets up, enables and opens the first session', async () => {
    const user = await createTestUser();
    const { secret, otpauthUrl } = await auth.setupTwoFactor(user.id);
    expect(otpauthUrl).toContain('otpauth://totp/');
    const session = await auth.enableTwoFactor(user.id, await generate({ secret }), { ip: '1.2.3.4' });
    expect(jwt.verifyAccess(session.accessToken).userId).toBe(user.id);
    expect((await User.findById(user.id))?.twoFactor?.enabled).toBe(true);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'auth.login_succeeded' }));
  });
});

describe('refresh and logout', () => {
  const openSession = async () => {
    const { user, secret } = await createTestUserWithTwoFactor(env);
    return { user, session: await auth.verifyTwoFactor(user.id, await generate({ secret }), {}) };
  };

  it('rotates the refresh token and signs a fresh access token', async () => {
    const { user, session } = await openSession();
    const renewed = await auth.refresh(session.refresh.token, {});
    expect(renewed).not.toBeNull();
    expect(renewed?.refresh.token).not.toBe(session.refresh.token);
    expect(jwt.verifyAccess(renewed?.accessToken ?? '').userId).toBe(user.id);
  });

  it('answers null for an unknown token', async () => {
    expect(await auth.refresh('f'.repeat(64), {})).toBeNull();
  });

  it('kills the session on logout, ignores a missing token', async () => {
    const { session } = await openSession();
    await auth.logout(session.refresh.token);
    expect(await auth.refresh(session.refresh.token, {})).toBeNull();
    await expect(auth.logout(undefined)).resolves.toBeUndefined();
  });
});

describe('authenticateAccess / authenticateChallenge', () => {
  it('accepts a current access token and rejects it once the session version moves', async () => {
    const user = await createTestUser();
    const token = jwt.signAccess(user.id, 0);
    await expect(auth.authenticateAccess(token)).resolves.toEqual({ userId: user.id });
    await User.updateOne({ _id: user._id }, { $inc: { sessionVersion: 1 } });
    await expect(auth.authenticateAccess(token)).rejects.toMatchObject({ statusCode: 401 });
  });

  it('rejects a token of a user that no longer exists', async () => {
    const user = await createTestUser();
    const token = jwt.signAccess(user.id, 0);
    await User.deleteOne({ _id: user._id });
    await expect(auth.authenticateAccess(token)).rejects.toMatchObject({ statusCode: 401 });
  });

  it('validates challenges by purpose and by session version', async () => {
    const user = await createTestUser();
    const challenge = jwt.signChallenge('2fa_enroll', user.id, 0);
    await expect(auth.authenticateChallenge(challenge, '2fa_enroll')).resolves.toEqual({ userId: user.id });
    await expect(auth.authenticateChallenge(challenge, '2fa_challenge')).rejects.toMatchObject({ statusCode: 401 });
    await User.updateOne({ _id: user._id }, { $inc: { sessionVersion: 1 } });
    await expect(auth.authenticateChallenge(challenge, '2fa_enroll')).rejects.toMatchObject({ statusCode: 401 });
  });
});

describe('getMe', () => {
  it('returns the public shape of the account', async () => {
    const user = await createTestUser();
    expect(await auth.getMe(user.id)).toEqual({ id: user.id, email: TEST_EMAIL, twoFactorEnabled: false });
  });

  it('answers 401 when the account is gone', async () => {
    const user = await createTestUser();
    await User.deleteOne({ _id: user._id });
    await expect(auth.getMe(user.id)).rejects.toMatchObject({ statusCode: 401 });
  });
});

describe('refresh after the account was reset', () => {
  it('refuses a token from before the reset, even one that revocation did not reach', async () => {
    const { user, secret } = await createTestUserWithTwoFactor(env);
    const session = await auth.verifyTwoFactor(user.id, await generate({ secret }), {});
    await User.updateOne({ _id: user.id }, { $inc: { sessionVersion: 1 } });
    expect(await auth.refresh(session.refresh.token, {})).toBeNull();
    expect(await RefreshToken.countDocuments({ revokedAt: null })).toBe(0);
  });
});
