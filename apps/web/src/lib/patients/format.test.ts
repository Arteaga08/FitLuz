import { describe, expect, it } from 'vitest';
import { formatMoney, formatPhone } from './format';

describe('patient formats', () => {
  it('groups a Mexican phone by its area code', () => {
    expect(formatPhone('+525512345678')).toBe('+52 55 1234 5678');
    expect(formatPhone('+524421234567')).toBe('+52 442 123 4567');
  });

  it('leaves other countries as stored', () => {
    expect(formatPhone('+14155550100')).toBe('+14155550100');
  });

  it('writes pesos without cents when there are none', () => {
    expect(formatMoney(70000)).toBe('$700');
    expect(formatMoney(70050)).toBe('$700.50');
  });
});
