import { generateSecret } from 'otplib';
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
  const user = await User.create({
    email: overrides.email ?? TEST_EMAIL,
    password: overrides.password ?? TEST_PASSWORD,
    twoFactor: { secret: createFieldCipher(env.encryptionKey).encrypt(secret), enabled: true, enabledAt: new Date() },
  });
  return { user, secret };
};

export { TEST_EMAIL, TEST_PASSWORD, createTestUser, createTestUserWithTwoFactor };
