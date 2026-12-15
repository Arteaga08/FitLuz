import type { PortalWeekDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { planRange, weekOfDay } from './planWeek';

// A plan that starts on a Wednesday: its weeks run Wednesday to Tuesday.
const data = (weekNumber: number, startDate: string): PortalWeekDto => ({
  today: '2026-12-16',
  weekCount: 3,
  week: { weekNumber, startDate, endDate: startDate, days: [] },
});

describe('planRange', () => {
  it('goes back to the first day of the plan from any week', () => {
    expect(planRange(data(1, '2026-12-09')).first).toBe('2026-12-09');
    expect(planRange(data(3, '2026-12-23')).first).toBe('2026-12-09');
  });

  it('reaches the end of the last week', () => {
    expect(planRange(data(2, '2026-12-16')).last).toBe('2026-12-29');
  });
});

describe('weekOfDay', () => {
  const current = data(2, '2026-12-16');

  it('numbers the weeks from the day the plan starts, not from Monday', () => {
    expect(weekOfDay('2026-12-09', current)).toBe(1);
    expect(weekOfDay('2026-12-15', current)).toBe(1);
    expect(weekOfDay('2026-12-16', current)).toBe(2);
    expect(weekOfDay('2026-12-29', current)).toBe(3);
  });

  it('is null outside the plan', () => {
    expect(weekOfDay('2026-12-08', current)).toBeNull();
    expect(weekOfDay('2026-12-30', current)).toBeNull();
  });
});
