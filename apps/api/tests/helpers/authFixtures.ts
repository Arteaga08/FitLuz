import { generateSecret } from 'otplib';
import { Types } from 'mongoose';
import type { Env } from '../../src/config/env';
import { User } from '../../src/models/User';
import { createFieldCipher } from '../../src/utils/fieldCipher';

const TEST_EMAIL = 'ana@example.com';
const TEST_PASSWORD = 'Clave-Segura#2026';

type UserOverrides = { email?: string; password?: string };

const createTestUser = (overrides: UserOverrides = {}) =>
  User.create({ email: overrides.email ?? TEST_EMAIL, password: overrides.password ?? TEST_PASSWORD });

// A user whose second factor is already active. Returns the plain secret so tests can generate valid codes.
const createTestUserWithTwoFactor = async (env: Pick<Env, 'encryptionKey'>, overrides: UserOverrides = {}) => {
  const secret = generateSecret();
  const _id = new Types.ObjectId();
  const encrypted = createFieldCipher(env.encryptionKey, 'totp').encrypt(secret, `user:${_id}:twoFactor.secret`);
  const user = await User.create({
    _id,
    email: overrides.email ?? TEST_EMAIL,
    password: overrides.password ?? TEST_PASSWORD,
    twoFactor: { secret: encrypted, enabled: true, enabledAt: new Date() },
  });
  return { user, secret };
};

export { TEST_EMAIL, TEST_PASSWORD, createTestUser, createTestUserWithTwoFactor };
