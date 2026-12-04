import { generate } from 'otplib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { User } from '../../src/models/User';
import { createTotpService } from '../../src/services/totpService';
import { AppError } from '../../src/utils/AppError';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { createTestUser, createTestUserWithTwoFactor } from '../helpers/authFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('totp_service_test');

const env = createTestEnv();
const cipher = createFieldCipher(env.encryptionKey, 'totp');
const START_EPOCH = 1_800_000_000;
let epoch = START_EPOCH;
const audit = { record: vi.fn().mockResolvedValue(undefined) };
const totp = createTotpService({ cipher, issuer: 'Mi Consultorio', audit, now: () => epoch });

const codeAt = (secret: string, seconds: number): Promise<string> => generate({ secret, epoch: seconds });

beforeEach(() => {
  audit.record.mockClear();
  epoch = START_EPOCH;
});

describe('setup', () => {
  it('stores the secret encrypted and pending, and returns the secret and the otpauth URL once', async () => {
    const user = await createTestUser();
    const result = await totp.setup(user.id);
    expect(result.secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(result.otpauthUrl).toMatch(/^otpauth:\/\/totp\/Mi%20Consultorio:ana%40example\.com\?/);
    expect(result.otpauthUrl).toContain(`secret=${result.secret}`);

    const raw = (await User.collection.findOne({ _id: user._id })) as unknown as {
      twoFactor: { secret: string; enabled: boolean };
    };
    expect(raw.twoFactor.enabled).toBe(false);
    expect(raw.twoFactor.secret).not.toContain(result.secret);
    expect(raw.twoFactor.secret.startsWith('v1:')).toBe(true);
    expect(cipher.decrypt(raw.twoFactor.secret, `user:${user.id}:twoFactor.secret`)).toBe(result.secret);
  });

  it('replaces a pending secret with a fresh one', async () => {
    const user = await createTestUser();
    const first = await totp.setup(user.id);
    const second = await totp.setup(user.id);
    expect(second.secret).not.toBe(first.secret);
  });

  it('refuses to replace an active second factor', async () => {
    const { user } = await createTestUserWithTwoFactor(env);
    await expect(totp.setup(user.id)).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe('enable', () => {
  it('activates the second factor with a valid code and audits it', async () => {
    const user = await createTestUser();
    const { secret } = await totp.setup(user.id);
    await totp.enable(user.id, await codeAt(secret, epoch), { ip: '1.2.3.4' });

    const stored = await User.findById(user.id).select('+twoFactor.lastTimeStep');
    expect(stored?.twoFactor?.enabled).toBe(true);
    expect(stored?.twoFactor?.enabledAt).toBeInstanceOf(Date);
    expect(stored?.twoFactor?.lastTimeStep).toBe(Math.floor(START_EPOCH / 30));
    expect(audit.record).toHaveBeenCalledWith({
      actorType: 'user',
      actorId: user.id,
      action: 'auth.2fa_enabled',
      module: 'auth',
      targetId: user.id,
      ip: '1.2.3.4',
    });
  });

  it('keeps it pending, answers 401 and audits a wrong code', async () => {
    const user = await createTestUser();
    await totp.setup(user.id);
    const error = await totp.enable(user.id, '000000', { ip: '1.2.3.4' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ statusCode: 401, message: 'Ese código no es correcto. Escribe el que muestra tu app en este momento.' });
    expect((await User.findById(user.id))?.twoFactor?.enabled).toBe(false);
    expect(audit.record).toHaveBeenCalledWith({
      actorType: 'user',
      actorId: user.id,
      action: 'auth.2fa_failed',
      module: 'auth',
      targetId: user.id,
      ip: '1.2.3.4',
    });
  });

  it('needs a setup first and cannot be repeated once active', async () => {
    const user = await createTestUser();
    await expect(totp.enable(user.id, '123456', {})).rejects.toMatchObject({ statusCode: 409 });
    const { secret } = await totp.setup(user.id);
    await totp.enable(user.id, await codeAt(secret, epoch), {});
    await expect(totp.enable(user.id, await codeAt(secret, epoch + 30), {})).rejects.toMatchObject({ statusCode: 409 });
  });

  it('treats a malformed code as a wrong code, not as a server error', async () => {
    const user = await createTestUser();
    await totp.setup(user.id);
    await expect(totp.enable(user.id, 'abc', {})).rejects.toMatchObject({ statusCode: 401 });
  });
});

describe('verify', () => {
  it('accepts a valid code', async () => {
    const { user, secret } = await createTestUserWithTwoFactor(env);
    await expect(totp.verify(user.id, await codeAt(secret, epoch), {})).resolves.toBeUndefined();
  });

  it('rejects the same code a second time (replay) but accepts the next one', async () => {
    const { user, secret } = await createTestUserWithTwoFactor(env);
    const code = await codeAt(secret, epoch);
    await totp.verify(user.id, code, {});
    await expect(totp.verify(user.id, code, { ip: '1.2.3.4' })).rejects.toMatchObject({ statusCode: 401 });
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'auth.2fa_failed' }));
    epoch += 30;
    await expect(totp.verify(user.id, await codeAt(secret, epoch), {})).resolves.toBeUndefined();
  });

  it('tolerates one step of clock drift and nothing more', async () => {
    const { user, secret } = await createTestUserWithTwoFactor(env);
    await expect(totp.verify(user.id, await codeAt(secret, epoch - 30), {})).resolves.toBeUndefined();
    await expect(totp.verify(user.id, await codeAt(secret, epoch - 120), {})).rejects.toMatchObject({ statusCode: 401 });
  });

  it('rejects wrong and malformed codes', async () => {
    const { user } = await createTestUserWithTwoFactor(env);
    await expect(totp.verify(user.id, '000000', {})).rejects.toMatchObject({ statusCode: 401 });
    await expect(totp.verify(user.id, 'abc', {})).rejects.toMatchObject({ statusCode: 401 });
  });

  it('rejects users whose second factor is not active, even with a code from a pending secret', async () => {
    const user = await createTestUser();
    const { secret } = await totp.setup(user.id);
    await expect(totp.verify(user.id, await codeAt(secret, epoch), {})).rejects.toMatchObject({ statusCode: 401 });
  });

  it('lets exactly one of two simultaneous uses of the same code through', async () => {
    const { user, secret } = await createTestUserWithTwoFactor(env);
    const code = await codeAt(secret, epoch);
    const results = await Promise.allSettled([totp.verify(user.id, code, {}), totp.verify(user.id, code, {})]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  });
});
