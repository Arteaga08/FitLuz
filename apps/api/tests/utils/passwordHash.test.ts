import { describe, expect, it } from 'vitest';
import { getDecoyHash, hashPassword, verifyPassword } from '../../src/utils/passwordHash';

describe('passwordHash', () => {
  it('hashes with bcrypt at 12 rounds and verifies the right password only', async () => {
    const hashed = await hashPassword('Clave-Segura#2026');
    expect(hashed).toMatch(/^\$2[aby]\$12\$/);
    expect(hashed).not.toContain('Clave-Segura');
    expect(await verifyPassword('Clave-Segura#2026', hashed)).toBe(true);
    expect(await verifyPassword('Otra-Clave#2026', hashed)).toBe(false);
  });

  it('salts every hash differently', async () => {
    expect(await hashPassword('Clave-Segura#2026')).not.toBe(await hashPassword('Clave-Segura#2026'));
  });

  it('exposes one stable decoy hash that no real password matches', async () => {
    const first = await getDecoyHash();
    expect(await getDecoyHash()).toBe(first);
    expect(first).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword('Clave-Segura#2026', first)).toBe(false);
  });
});
