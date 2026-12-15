import { describe, expect, it } from 'vitest';
import { formatCalendarWeekday, formatDayTitle, formatInstantWeekday, formatMonthTitle, formatTime } from './format';

const date = new Date(2026, 11, 8, 12);

describe('date titles', () => {
  it('writes the day as in the header', () => {
    expect(formatDayTitle(date)).toBe('Martes 8 de diciembre');
  });

  it('writes the month with its year', () => {
    expect(formatMonthTitle(date)).toBe('Diciembre de 2026');
  });
});

describe('calendar weekday and time', () => {
  it('writes a calendar day with its weekday', () => {
    expect(formatCalendarWeekday('2026-12-08')).toBe('martes 8 de diciembre');
  });

  it('writes the hour of an instant in the time zone of the practice', () => {
    expect(formatTime('2026-12-08T17:05:00.000Z')).toBe('11:05');
  });

  it('writes the weekday of an instant in the time zone of the practice', () => {
    // 04:00 UTC is still the 29th in Mexico City.
    expect(formatInstantWeekday('2026-12-30T04:00:00.000Z')).toBe('Martes 29 de diciembre');
  });
});
