import { describe, expect, it } from 'vitest';
import { addDays, addMonths, clampIso, monthGrid, toIso } from './calendar';

describe('calendar math on YYYY-MM-DD', () => {
  it('writes a local date without shifting the day', () => {
    expect(toIso(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('adds months keeping the day inside the month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
  });

  it('keeps a day inside its limits', () => {
    expect(clampIso('1800-01-01', '1900-01-01', '2026-12-09')).toBe('1900-01-01');
    expect(clampIso('2030-01-01', '1900-01-01', '2026-12-09')).toBe('2026-12-09');
  });

  it('lays out a month starting on Monday', () => {
    const weeks = monthGrid('2026-12-08');
    expect(weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });
});
