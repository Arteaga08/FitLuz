import { describe, expect, it } from 'vitest';
import { formatDayTitle, formatMonthTitle } from './format';

const date = new Date(2026, 11, 8, 12);

describe('date titles', () => {
  it('writes the day as in the header', () => {
    expect(formatDayTitle(date)).toBe('Martes 8 de diciembre');
  });

  it('writes the month with its year', () => {
    expect(formatMonthTitle(date)).toBe('Diciembre de 2026');
  });
});
