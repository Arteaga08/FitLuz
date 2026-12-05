import type { RoutineDay, RoutineOverride, RoutineSession } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { overridesFit, resolveWeek, totalDays, weekCount, weekRange } from '../../src/utils/planWeeks';
import { parseCalendarDay } from '../../src/utils/calendarDay';

const day = (input: string): Date => {
  const parsed = parseCalendarDay(input);
  if (!parsed) throw new Error(`bad day ${input}`);
  return parsed;
};

const session = (title: string): RoutineSession => ({ title, exercises: [] });
const base: RoutineDay[] = [
  { weekday: 'mon', ...session('Pierna') },
  { weekday: 'wed', ...session('Pecho') },
  { weekday: 'fri', ...session('Espalda') },
];

const plan = (startDate: string, endDate: string, overrides: RoutineOverride[] = []) => ({
  startDate: day(startDate),
  endDate: day(endDate),
  baseWeek: base,
  overrides,
});

describe('planWeeks', () => {
  it('counts a 7-day plan as one week and a 10-day plan as two', () => {
    expect(totalDays(day('2026-12-07'), day('2026-12-13'))).toBe(7);
    expect(weekCount(day('2026-12-07'), day('2026-12-13'))).toBe(1);
    expect(weekCount(day('2026-12-07'), day('2026-12-16'))).toBe(2);
  });

  it('clips the last week to the end date', () => {
    const range = weekRange(day('2026-12-07'), day('2026-12-16'), 2);
    expect(range && [range.start.toISOString().slice(0, 10), range.end.toISOString().slice(0, 10)]).toEqual([
      '2026-12-14',
      '2026-12-16',
    ]);
  });

  it('maps the weekdays from the real dates when the plan starts on a Wednesday', () => {
    const week = resolveWeek(plan('2026-12-09', '2026-12-22'), 1);
    expect(week?.days.map((entry) => entry.weekday)).toEqual(['wed', 'thu', 'fri', 'sat', 'sun', 'mon', 'tue']);
    expect(week?.days[0]).toMatchObject({ date: '2026-12-09', session: { title: 'Pecho' }, isOverride: false });
  });

  it('gives a rest day (null) where the base week has no session', () => {
    const week = resolveWeek(plan('2026-12-07', '2026-12-13'), 1);
    expect(week?.days.find((entry) => entry.weekday === 'sun')?.session).toBeNull();
  });

  it('applies an override only to its week and weekday', () => {
    const overrides: RoutineOverride[] = [{ weekNumber: 3, weekday: 'wed', session: session('Hombro') }];
    const p = plan('2026-12-07', '2027-01-03', overrides);
    const week3 = resolveWeek(p, 3);
    expect(week3?.days.find((entry) => entry.weekday === 'wed')).toMatchObject({ session: { title: 'Hombro' }, isOverride: true });
    expect(week3?.days.find((entry) => entry.weekday === 'mon')).toMatchObject({ session: { title: 'Pierna' }, isOverride: false });
    expect(resolveWeek(p, 2)?.days.find((entry) => entry.weekday === 'wed')).toMatchObject({
      session: { title: 'Pecho' },
      isOverride: false,
    });
  });

  it('treats a null override as a rest day', () => {
    const p = plan('2026-12-07', '2026-12-13', [{ weekNumber: 1, weekday: 'mon', session: null }]);
    expect(resolveWeek(p, 1)?.days[0]).toMatchObject({ weekday: 'mon', session: null, isOverride: true });
  });

  it('returns null for a week out of range', () => {
    const p = plan('2026-12-07', '2026-12-13');
    expect(resolveWeek(p, 0)).toBeNull();
    expect(resolveWeek(p, 2)).toBeNull();
    expect(resolveWeek(p, 1.5)).toBeNull();
  });

  it('handles a plan that crosses the year', () => {
    const week = resolveWeek(plan('2026-12-28', '2027-01-10'), 2);
    expect(week).toMatchObject({ weekNumber: 2, startDate: '2027-01-04', endDate: '2027-01-10' });
    expect(week?.days).toHaveLength(7);
  });

  it('says whether the overrides fit inside the dates', () => {
    const start = day('2026-12-07');
    const end = day('2026-12-16'); // week 2 only has Mon, Tue and Wed
    expect(overridesFit(start, end, [{ weekNumber: 2, weekday: 'tue', session: null }])).toBe(true);
    expect(overridesFit(start, end, [{ weekNumber: 2, weekday: 'thu', session: null }])).toBe(false);
    expect(overridesFit(start, end, [{ weekNumber: 3, weekday: 'mon', session: null }])).toBe(false);
    expect(overridesFit(start, end, [])).toBe(true);
  });
});
