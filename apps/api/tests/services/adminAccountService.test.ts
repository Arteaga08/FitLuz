import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RefreshToken } from '../../src/models/RefreshToken';
import { User } from '../../src/models/User';
import { createAdminAccountService } from '../../src/services/adminAccountService';
import { createSessionService } from '../../src/services/sessionService';
import { AppError } from '../../src/utils/AppError';
import { verifyPassword } from '../../src/utils/passwordHash';
import { TEST_EMAIL, TEST_PASSWORD, createTestUser, createTestUserWithTwoFactor } from '../helpers/authFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('admin_account_service_test');

const env = createTestEnv();
const audit = { record: vi.fn().mockResolvedValue(undefined) };
const sessions = createSessionService({ audit });
const admin = createAdminAccountService({ sessions, audit });
const NEW_PASSWORD = 'Nueva-Clave#2027';

beforeEach(() => {
  audit.record.mockClear();
});

describe('createAdmin', () => {
  it('creates the single account with a normalized email and a hashed password, and audits it', async () => {
    await admin.createAdmin({ email: '  Ana@Example.COM ', password: TEST_PASSWORD });
    const user = await User.findOne({ email: TEST_EMAIL }).select('+password');
    expect(user).not.toBeNull();
    expect(user?.password).toMatch(/^\$2[aby]\$12\$/);
    expect(user?.twoFactor?.enabled).toBe(false);
    expect(audit.record).toHaveBeenCalledWith({
      actorType: 'system',
      action: 'auth.admin_created',
      module: 'auth',
      targetId: user?.id,
    });
  });

  it('refuses to create a second account: the system has a single user', async () => {
    await createTestUser();
    const error = await admin.createAdmin({ email: 'otra@example.com', password: TEST_PASSWORD }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ statusCode: 409, message: 'Ya existe una cuenta. Este sistema solo admite una usuaria.' });
    expect(await User.countDocuments()).toBe(1);
  });

  it('refuses a weak password and lists what is missing, creating nothing', async () => {
    const error = await admin.createAdmin({ email: TEST_EMAIL, password: 'corta' }).catch((e: unknown) => e);
    expect(error).toMatchObject({ statusCode: 400 });
    expect((error as AppError).message).toContain('Debe tener al menos 12 caracteres.');
    expect((error as AppError).message).toContain('Debe incluir al menos una letra mayúscula.');
    expect(await User.countDocuments()).toBe(0);
  });
});

describe('resetPassword', () => {
  it('sets the new password, bumps the session version, revokes every refresh token and audits', async () => {
    const user = await createTestUser();
    const { token } = await sessions.issue(user.id, 0);

    await admin.resetPassword({ email: TEST_EMAIL, password: NEW_PASSWORD });

    const stored = await User.findById(user.id).select('+password');
    expect(await verifyPassword(NEW_PASSWORD, stored?.password ?? '')).toBe(true);
    expect(await verifyPassword(TEST_PASSWORD, stored?.password ?? '')).toBe(false);
    expect(stored?.sessionVersion).toBe(1);
    expect(await sessions.rotate(token, {})).toBeNull();
    expect(audit.record).toHaveBeenCalledWith({
      actorType: 'system',
      action: 'auth.password_reset',
      module: 'auth',
      targetId: user.id,
    });
  });

  it('keeps the second factor untouched', async () => {
    const { user } = await createTestUserWithTwoFactor(env);
    await admin.resetPassword({ email: TEST_EMAIL, password: NEW_PASSWORD });
    expect((await User.findById(user.id))?.twoFactor?.enabled).toBe(true);
  });

  it('rejects a weak password without changing anything', async () => {
    const user = await createTestUser();
    await expect(admin.resetPassword({ email: TEST_EMAIL, password: 'corta' })).rejects.toMatchObject({ statusCode: 400 });
    const stored = await User.findById(user.id).select('+password');
    expect(await verifyPassword(TEST_PASSWORD, stored?.password ?? '')).toBe(true);
    expect(stored?.sessionVersion).toBe(0);
  });

  it('answers 404 for an unknown email', async () => {
    await expect(admin.resetPassword({ email: 'nadie@example.com', password: NEW_PASSWORD })).rejects.toMatchObject({
      statusCode: 404,
      message: 'No encontramos una cuenta con ese correo.',
    });
  });
});

describe('resetTwoFactor', () => {
  it('wipes the secret, turns the second factor off, bumps the session version and revokes sessions', async () => {
    const { user } = await createTestUserWithTwoFactor(env);
    const { token } = await sessions.issue(user.id, 0);
    await User.updateOne({ _id: user._id }, {
      $set: { 'twoFactor.lastTimeStep': 9, 'twoFactor.failedCodes': 10, 'twoFactor.failedCodesSince': new Date() },
    });

    await admin.resetTwoFactor({ email: TEST_EMAIL });

    const stored = await User.findById(user.id).select(
      '+twoFactor.secret +twoFactor.lastTimeStep +twoFactor.failedCodes +twoFactor.failedCodesSince',
    );
    expect(stored?.twoFactor?.enabled).toBe(false);
    expect(stored?.twoFactor?.secret).toBeUndefined();
    expect(stored?.twoFactor?.enabledAt).toBeUndefined();
    expect(stored?.twoFactor?.lastTimeStep).toBeUndefined();
    expect(stored?.twoFactor?.failedCodes).toBeUndefined();
    expect(stored?.twoFactor?.failedCodesSince).toBeUndefined();
    expect(stored?.sessionVersion).toBe(1);
    expect(await sessions.rotate(token, {})).toBeNull();
    expect(await RefreshToken.countDocuments({ revokedAt: null })).toBe(0);
    expect(audit.record).toHaveBeenCalledWith({
      actorType: 'system',
      action: 'auth.2fa_reset',
      module: 'auth',
      targetId: user.id,
    });
  });

  it('answers 404 for an unknown email', async () => {
    await expect(admin.resetTwoFactor({ email: 'nadie@example.com' })).rejects.toMatchObject({ statusCode: 404 });
  });
});
