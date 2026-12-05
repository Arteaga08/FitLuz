import { describe, expect, it } from 'vitest';
import { addCalendarDays, zonedDayStartUtc } from '../../src/utils/zonedTime';

const MX = 'America/Mexico_City';

describe('zonedDayStartUtc', () => {
  it('returns the instant of local midnight in Mexico City (UTC-6)', () => {
    expect(zonedDayStartUtc('2026-12-05', MX)?.toISOString()).toBe('2026-12-05T06:00:00.000Z');
  });

  it('crosses the year boundary', () => {
    expect(zonedDayStartUtc('2027-01-01', MX)?.toISOString()).toBe('2027-01-01T06:00:00.000Z');
    expect(zonedDayStartUtc('2026-12-31', MX)?.toISOString()).toBe('2026-12-31T06:00:00.000Z');
  });

  it('returns null for a malformed day or one that does not exist', () => {
    expect(zonedDayStartUtc('2026-02-30', MX)).toBeNull();
    expect(zonedDayStartUtc('05/12/2026', MX)).toBeNull();
  });

  it('does not assume a fixed offset: a zone with daylight saving changes around the switch', () => {
    // New York: UTC-5 before 2026-03-08 and UTC-4 after it; UTC-4 before 2026-11-01 and UTC-5 after it.
    expect(zonedDayStartUtc('2026-03-07', 'America/New_York')?.toISOString()).toBe('2026-03-07T05:00:00.000Z');
    expect(zonedDayStartUtc('2026-03-08', 'America/New_York')?.toISOString()).toBe('2026-03-08T05:00:00.000Z');
    expect(zonedDayStartUtc('2026-03-09', 'America/New_York')?.toISOString()).toBe('2026-03-09T04:00:00.000Z');
    expect(zonedDayStartUtc('2026-11-01', 'America/New_York')?.toISOString()).toBe('2026-11-01T04:00:00.000Z');
    expect(zonedDayStartUtc('2026-11-02', 'America/New_York')?.toISOString()).toBe('2026-11-02T05:00:00.000Z');
  });
});

describe('addCalendarDays', () => {
  it('adds and subtracts days across month and year boundaries', () => {
    expect(addCalendarDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addCalendarDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addCalendarDays('2026-12-05', 0)).toBe('2026-12-05');
  });
});
