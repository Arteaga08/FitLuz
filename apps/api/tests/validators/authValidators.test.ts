import type { ObjectSchema } from 'joi';
import { describe, expect, it } from 'vitest';
import { codeSchema, emailSchema, loginSchema } from '../../src/validators/authValidators';

// Same options the validate middleware uses.
const run = (schema: ObjectSchema, value: unknown) =>
  schema.validate(value, { abortEarly: false, stripUnknown: true, convert: true });

describe('loginSchema', () => {
  it('trims and lowercases the email and keeps the password byte for byte', () => {
    const { value, error } = run(loginSchema, { email: '  Ana@Example.COM ', password: ' Clave-Segura#2026 ' });
    expect(error).toBeUndefined();
    expect(value).toEqual({ email: 'ana@example.com', password: ' Clave-Segura#2026 ' });
  });

  it('asks in plain Spanish for a valid email', () => {
    expect(run(loginSchema, { email: 'no-es-correo', password: 'x' }).error?.message).toBe('Ese correo no parece válido.');
    expect(run(loginSchema, { password: 'x' }).error?.message).toBe('Escribe tu correo.');
  });

  it('asks for a password and rejects absurdly long ones', () => {
    expect(run(loginSchema, { email: 'ana@example.com' }).error?.message).toBe('Escribe tu contraseña.');
    expect(run(loginSchema, { email: 'ana@example.com', password: 'a'.repeat(129) }).error?.message).toBe(
      'Esa contraseña es demasiado larga.',
    );
  });

  it('drops fields it does not know (no mass assignment)', () => {
    const { value } = run(loginSchema, { email: 'ana@example.com', password: 'x', role: 'admin' });
    expect(value).toEqual({ email: 'ana@example.com', password: 'x' });
  });
});

describe('codeSchema', () => {
  it('accepts exactly six digits and ignores the spaces authenticator apps show', () => {
    expect(run(codeSchema, { code: '123456' }).value).toEqual({ code: '123456' });
    expect(run(codeSchema, { code: '123 456' }).value).toEqual({ code: '123456' });
  });

  it('rejects anything else with a friendly message', () => {
    for (const code of ['12345', '1234567', 'abcdef', '', 123456]) {
      expect(run(codeSchema, { code }).error?.message).toMatch(/^(El código tiene 6 números\.|Escribe el código de tu app\.)$/);
    }
    expect(run(codeSchema, {}).error?.message).toBe('Escribe el código de tu app.');
  });
});

describe('emailSchema', () => {
  it('is the same normalized email rule used by the admin scripts', () => {
    expect(emailSchema.validate(' Ana@Example.com ').value).toBe('ana@example.com');
    expect(emailSchema.validate('nope').error).toBeDefined();
  });
});
