import { describe, expect, it } from 'vitest';
import { routinesOn, weekDays, weekStart, weekdayOf } from './ownerWeek';

describe('ownerWeek', () => {
  it('tells the weekday of a calendar day', () => {
    expect(weekdayOf('2026-12-07')).toBe('mon');
    expect(weekdayOf('2026-12-08')).toBe('tue');
    expect(weekdayOf('2026-12-13')).toBe('sun');
  });

  it('picks the routines whose weekdays include the day, in her order', () => {
    const routines = [
      { id: 'a', weekdays: ['tue', 'thu'] as const },
      { id: 'b', weekdays: ['wed'] as const },
      { id: 'c', weekdays: ['tue'] as const },
      { id: 'd', weekdays: [] as const },
    ].map((routine) => ({ ...routine, weekdays: [...routine.weekdays] }));
    expect(routinesOn(routines, '2026-12-08').map((routine) => routine.id)).toEqual(['a', 'c']);
    expect(routinesOn(routines, '2026-12-12')).toEqual([]);
  });

  it('starts the week on Monday, also from a Sunday', () => {
    expect(weekStart('2026-12-13')).toBe('2026-12-07');
    expect(weekStart('2026-12-07')).toBe('2026-12-07');
    expect(weekDays('2026-12-10')).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
  });

  it('goes across a month and a year', () => {
    expect(weekDays('2026-12-31')[0]).toBe('2026-12-28');
    expect(weekDays('2026-12-31')[6]).toBe('2027-01-03');
  });
});
