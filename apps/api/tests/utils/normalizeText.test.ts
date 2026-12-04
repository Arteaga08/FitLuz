import { describe, expect, it } from 'vitest';
import { normalizeText } from '../../src/utils/normalizeText';

describe('normalizeText', () => {
  it('lowercases, strips accents and collapses whitespace', () => {
    expect(normalizeText('  María   José  PÉREZ ')).toBe('maria jose perez');
  });

  it('keeps the letter ñ distinguishable only by its base letter (same as accents)', () => {
    expect(normalizeText('Muñoz')).toBe('munoz');
  });

  it('returns an empty string for blank input', () => {
    expect(normalizeText('   ')).toBe('');
  });
});
