import { describe, expect, it } from 'vitest';
import { getPasswordProblems } from '../../src/utils/passwordPolicy';

describe('getPasswordProblems', () => {
  it('accepts a long password with an uppercase letter and a symbol', () => {
    expect(getPasswordProblems('Clave-Segura#2026')).toEqual([]);
  });

  it('asks for at least 12 characters', () => {
    expect(getPasswordProblems('Corta#1')).toEqual(['Debe tener al menos 12 caracteres.']);
  });

  it('asks for an uppercase letter', () => {
    expect(getPasswordProblems('clave-segura#2026')).toEqual(['Debe incluir al menos una letra mayúscula.']);
  });

  it('asks for a symbol (letters, digits and spaces do not count)', () => {
    expect(getPasswordProblems('ClaveSegura 2026')).toEqual(['Debe incluir al menos un símbolo, por ejemplo ! # $ %.']);
  });

  it('rejects anything over 72 bytes, the real bcrypt limit, counting accents as two bytes', () => {
    const tooLong = `A#${'á'.repeat(36)}`; // 2 + 72 bytes
    expect(getPasswordProblems(tooLong)).toContain('Es demasiado larga: usa menos de 72 caracteres (las letras con acento cuentan doble).');
    expect(getPasswordProblems(`A#${'a'.repeat(70)}`)).toEqual([]); // exactly 72 bytes
  });

  it('reports every problem at once', () => {
    expect(getPasswordProblems('corta')).toHaveLength(3);
  });
});
