import { describe, expect, it } from 'vitest';
import { readAdminCredentials, readAdminEmail } from '../../src/utils/adminCredentials';

describe('readAdminEmail', () => {
  it('normalizes ADMIN_EMAIL', () => {
    expect(readAdminEmail({ ADMIN_EMAIL: '  Ana@Example.COM ' })).toBe('ana@example.com');
  });

  it('explains a missing or malformed ADMIN_EMAIL without echoing it', () => {
    expect(() => readAdminEmail({})).toThrow('Falta ADMIN_EMAIL o no parece un correo válido.');
    expect(() => readAdminEmail({ ADMIN_EMAIL: 'no-es-correo' })).toThrow('Falta ADMIN_EMAIL o no parece un correo válido.');
  });
});

describe('readAdminCredentials', () => {
  it('returns the email and the password untouched', () => {
    expect(readAdminCredentials({ ADMIN_EMAIL: 'ana@example.com', ADMIN_PASSWORD: ' Clave-Segura#2026 ' })).toEqual({
      email: 'ana@example.com',
      password: ' Clave-Segura#2026 ',
    });
  });

  it('requires ADMIN_PASSWORD and never mentions its value', () => {
    expect(() => readAdminCredentials({ ADMIN_EMAIL: 'ana@example.com' })).toThrow('Falta ADMIN_PASSWORD.');
    expect(() => readAdminCredentials({ ADMIN_EMAIL: 'ana@example.com', ADMIN_PASSWORD: '' })).toThrow('Falta ADMIN_PASSWORD.');
  });
});
