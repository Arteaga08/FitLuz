import { generate } from 'otplib';
import { describe, expect, it, vi } from 'vitest';
import { User } from '../../src/models/User';
import { createTotpService } from '../../src/services/totpService';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { createTestUser, createTestUserWithTwoFactor } from '../helpers/authFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('totp_binding_test');

const env = createTestEnv();
const EPOCH = 1_800_000_000;
const audit = { record: vi.fn().mockResolvedValue(undefined) };
const totp = createTotpService({
  cipher: createFieldCipher(env.encryptionKey, 'totp'),
  issuer: 'Mi Consultorio',
  audit,
  now: () => EPOCH,
});

const storedSecret = async (userId: string): Promise<string> => {
  const raw = (await User.collection.findOne({ _id: new User.base.Types.ObjectId(userId) })) as unknown as {
    twoFactor: { secret: string };
  };
  return raw.twoFactor.secret;
};

describe('TOTP secret binding to its owner', () => {
  it('stores a versioned payload for the active fixture user as well', async () => {
    const { user } = await createTestUserWithTwoFactor(env);
    expect((await storedSecret(user.id)).startsWith('v1:')).toBe(true);
  });

  it('fails verification when the stored secret is copied from another user', async () => {
    const { user: owner, secret } = await createTestUserWithTwoFactor(env, { email: 'owner@example.com' });
    const thief = await createTestUser({ email: 'thief@example.com' });
    await User.updateOne(
      { _id: thief._id },
      { $set: { 'twoFactor.secret': await storedSecret(owner.id), 'twoFactor.enabled': true } },
    );
    const code = await generate({ secret, epoch: EPOCH });

    await expect(totp.verify(thief.id, code, {})).rejects.toThrow();
    await expect(totp.verify(owner.id, code, {})).resolves.toBeUndefined();
  });

  it('fails enable when a pending secret is copied from another user', async () => {
    const victim = await createTestUser({ email: 'victim@example.com' });
    const { secret } = await totp.setup(victim.id);
    const other = await createTestUser({ email: 'other@example.com' });
    await User.updateOne({ _id: other._id }, { $set: { 'twoFactor.secret': await storedSecret(victim.id) } });

    await expect(totp.enable(other.id, await generate({ secret, epoch: EPOCH }), {})).rejects.toThrow();
  });
});
