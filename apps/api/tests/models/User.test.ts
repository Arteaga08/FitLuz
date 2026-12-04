import { describe, expect, it } from 'vitest';
import { User } from '../../src/models/User';
import { verifyPassword } from '../../src/utils/passwordHash';
import { TEST_PASSWORD, createTestUser } from '../helpers/authFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('user_model_test');

describe('User model', () => {
  it('normalizes the email and applies safe defaults', async () => {
    const user = await createTestUser({ email: '  Ana@Example.COM ' });
    expect(user.email).toBe('ana@example.com');
    expect(user.sessionVersion).toBe(0);
    expect(user.twoFactor?.enabled).toBe(false);
  });

  it('stores only a bcrypt hash of the password', async () => {
    const user = await createTestUser();
    const stored = await User.findById(user.id).select('+password');
    expect(stored?.password).not.toBe(TEST_PASSWORD);
    expect(stored?.password).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword(TEST_PASSWORD, stored?.password ?? '')).toBe(true);
  });

  it('does not rehash the password when an unrelated field changes', async () => {
    const user = await createTestUser();
    const before = (await User.findById(user.id).select('+password'))?.password;
    const loaded = await User.findById(user.id).select('+password');
    if (!loaded) throw new Error('user not found');
    loaded.sessionVersion = 3;
    await loaded.save();
    expect((await User.findById(user.id).select('+password'))?.password).toBe(before);
  });

  it('rehashes the password when it changes', async () => {
    const user = await createTestUser();
    const before = (await User.findById(user.id).select('+password'))?.password;
    const loaded = await User.findById(user.id);
    if (!loaded) throw new Error('user not found');
    loaded.password = 'Nueva-Clave#2027';
    await loaded.save();
    const after = (await User.findById(user.id).select('+password'))?.password ?? '';
    expect(after).not.toBe(before);
    expect(await verifyPassword('Nueva-Clave#2027', after)).toBe(true);
  });

  it('never selects the password or the TOTP fields by default', async () => {
    const user = await createTestUser();
    await User.updateOne({ _id: user._id }, { $set: { 'twoFactor.secret': 'cipher', 'twoFactor.lastTimeStep': 7 } });
    const plain = (await User.findById(user.id))?.toObject();
    expect(plain).not.toHaveProperty('password');
    expect(plain?.twoFactor).not.toHaveProperty('secret');
    expect(plain?.twoFactor).not.toHaveProperty('lastTimeStep');
    const full = await User.findById(user.id).select('+twoFactor.secret +twoFactor.lastTimeStep');
    expect(full?.twoFactor?.secret).toBe('cipher');
    expect(full?.twoFactor?.lastTimeStep).toBe(7);
  });

  it('rejects a duplicated email regardless of case', async () => {
    await createTestUser({ email: 'ana@example.com' });
    await expect(createTestUser({ email: 'ANA@Example.com' })).rejects.toMatchObject({ code: 11000 });
  });
});
