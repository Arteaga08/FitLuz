import { describe, expect, it } from 'vitest';
import { ageOn, formatChange, formatDay, formatInstantDay, formatMoney, formatNumber } from '../../src/utils/pdfFormat';

describe('pdfFormat', () => {
  it('formats numbers with up to two decimals in es-MX', () => {
    expect(formatNumber(72)).toBe('72');
    expect(formatNumber(72.456)).toBe('72.46');
    expect(formatNumber(1450)).toBe('1,450');
  });

  it('shows the sign of a change and names a zero change', () => {
    expect(formatChange(1.5)).toBe('+1.5');
    expect(formatChange(-2)).toBe('-2');
    expect(formatChange(0)).toBe('Sin cambio');
  });

  it('formats a calendar day without shifting it by time zone', () => {
    expect(formatDay('2026-12-07')).toBe('7 dic 2026');
    expect(formatDay('2026-01-01')).toBe('1 ene 2026');
  });

  it('formats an instant on its Mexico City day', () => {
    expect(formatInstantDay('2026-12-08T03:00:00.000Z')).toBe('7 dic 2026');
  });

  it('formats cents as Mexican pesos', () => {
    expect(formatMoney(120050)).toBe('$1,200.50');
  });

  it('computes the age on a given day', () => {
    expect(ageOn('1990-12-08', '2026-12-07')).toBe(35);
    expect(ageOn('1990-12-07', '2026-12-07')).toBe(36);
  });
});
