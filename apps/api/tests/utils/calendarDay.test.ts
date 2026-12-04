import { describe, expect, it } from 'vitest';
import { formatCalendarDay, parseCalendarDay, todayInZone } from '../../src/utils/calendarDay';

describe('calendarDay', () => {
  it('parses a day as midnight UTC', () => {
    expect(parseCalendarDay('2026-12-04')?.toISOString()).toBe('2026-12-04T00:00:00.000Z');
  });

  it('round-trips parse and format', () => {
    const date = parseCalendarDay('2026-01-31');
    expect(date && formatCalendarDay(date)).toBe('2026-01-31');
  });

  it('accepts Feb 29 only in leap years', () => {
    expect(parseCalendarDay('2028-02-29')).not.toBeNull();
    expect(parseCalendarDay('2026-02-29')).toBeNull();
  });

  it.each(['2026-02-30', '2026-13-01', '2026-00-10', '2026-1-1', '26-01-01', '2026-01-01T00:00:00Z', '', 'hoy'])(
    'rejects %j',
    (input) => {
      expect(parseCalendarDay(input)).toBeNull();
    },
  );

  it('resolves today in the given zone, not in UTC', () => {
    // 03:00 UTC on Dec 5 is still Dec 4 in Mexico City (UTC-6).
    const now = new Date('2026-12-05T03:00:00Z');
    expect(todayInZone(now, 'America/Mexico_City')).toBe('2026-12-04');
    expect(todayInZone(now, 'UTC')).toBe('2026-12-05');
  });
});
