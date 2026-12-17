import { generate } from 'otplib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { User } from '../../src/models/User';
import { createTotpService } from '../../src/services/totpService';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { createTestUser, createTestUserWithTwoFactor } from '../helpers/authFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('two_factor_attempts_test');

const env = createTestEnv();
const cipher = createFieldCipher(env.encryptionKey, 'totp');
const START_EPOCH = 1_800_000_000;
const HOUR = 60 * 60;
let epoch = START_EPOCH;
const audit = { record: vi.fn().mockResolvedValue(undefined) };
const totp = createTotpService({ cipher, issuer: 'Mi Consultorio', audit, now: () => epoch });

const goodCode = (secret: string): Promise<string> => generate({ secret, epoch });
// Never one of the codes accepted right now or in the next window.
const WRONG_CODE = 'abc';

const failTimes = async (userId: string, times: number): Promise<void> => {
  for (let index = 0; index < times; index += 1) {
    await expect(totp.verify(userId, WRONG_CODE, {})).rejects.toMatchObject({ statusCode: 401 });
  }
};

beforeEach(() => {
  epoch = START_EPOCH;
});

describe('per account cap on 2FA codes', () => {
  it('blocks after 10 wrong codes, even a correct one', async () => {
    const { user, secret } = await createTestUserWithTwoFactor(env);
    await failTimes(user.id, 10);
    await expect(totp.verify(user.id, await goodCode(secret), {})).rejects.toMatchObject({
      statusCode: 429,
      message: 'Demasiados códigos incorrectos. Espera una hora e intenta de nuevo.',
    });
  });

  it('checks at most 10 of many simultaneous codes', async () => {
    const { user } = await createTestUserWithTwoFactor(env);
    const results = await Promise.allSettled(Array.from({ length: 30 }, () => totp.verify(user.id, WRONG_CODE, {})));
    const statuses = results.map((result) => (result as PromiseRejectedResult).reason.statusCode);
    expect(statuses.filter((status) => status === 401)).toHaveLength(10);
    expect(statuses.filter((status) => status === 429)).toHaveLength(20);
  });

  it('starts over after a correct code', async () => {
    const { user, secret } = await createTestUserWithTwoFactor(env);
    await failTimes(user.id, 9);
    await totp.verify(user.id, await goodCode(secret), {});
    await failTimes(user.id, 10);
  });

  it('opens again when the hour is over, and blocked attempts do not extend it', async () => {
    const { user, secret } = await createTestUserWithTwoFactor(env);
    await failTimes(user.id, 10);
    epoch = START_EPOCH + HOUR - 1;
    await expect(totp.verify(user.id, await goodCode(secret), {})).rejects.toMatchObject({ statusCode: 429 });
    epoch = START_EPOCH + HOUR;
    await expect(totp.verify(user.id, await goodCode(secret), {})).resolves.toBeUndefined();
  });

  it('counts enable against the same cap', async () => {
    const user = await createTestUser();
    const { secret } = await totp.setup(user.id);
    for (let index = 0; index < 10; index += 1) {
      await expect(totp.enable(user.id, WRONG_CODE, {})).rejects.toMatchObject({ statusCode: 401 });
    }
    await expect(totp.enable(user.id, await goodCode(secret), {})).rejects.toMatchObject({ statusCode: 429 });
  });

  it('keeps the count in the database, so a restart does not clear it', async () => {
    const { user } = await createTestUserWithTwoFactor(env);
    await failTimes(user.id, 3);
    const stored = await User.findById(user.id).select('+twoFactor.failedCodes');
    expect(stored?.twoFactor?.failedCodes).toBe(3);
  });
});
