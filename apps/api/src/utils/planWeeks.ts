import type { ResolvedWeekDto, RoutineDay, RoutineOverride, Weekday } from '@app/shared';
import { formatCalendarDay } from './calendarDay';

const DAY_MS = 24 * 60 * 60 * 1000;
// Date#getUTCDay() order: Sunday is 0.
const WEEKDAY_BY_INDEX: readonly Weekday[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

type WeekPlan = { startDate: Date; endDate: Date; baseWeek: readonly RoutineDay[]; overrides: readonly RoutineOverride[] };

const weekdayOf = (date: Date): Weekday => WEEKDAY_BY_INDEX[date.getUTCDay()] as Weekday;

// Both ends included. Dates are calendar days stored as midnight UTC.
const totalDays = (start: Date, end: Date): number => Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;

const weekCount = (start: Date, end: Date): number => Math.ceil(totalDays(start, end) / 7);

// Week n covers [start + 7(n-1), start + 7n - 1], clipped to the end date. Null when n is not a week of the plan.
const weekRange = (start: Date, end: Date, n: number): { start: Date; end: Date } | null => {
  if (!Number.isInteger(n) || n < 1 || n > weekCount(start, end)) return null;
  const first = new Date(start.getTime() + (n - 1) * 7 * DAY_MS);
  const last = new Date(Math.min(first.getTime() + 6 * DAY_MS, end.getTime()));
  return { start: first, end: last };
};

// Pure: the base week plus the exceptions of week n. An exception wins over the base, and a null session is a rest day.
const resolveWeek = (plan: WeekPlan, n: number): ResolvedWeekDto | null => {
  const range = weekRange(plan.startDate, plan.endDate, n);
  if (!range) return null;
  const days: ResolvedWeekDto['days'] = [];
  for (let time = range.start.getTime(); time <= range.end.getTime(); time += DAY_MS) {
    const date = new Date(time);
    const weekday = weekdayOf(date);
    const override = plan.overrides.find((entry) => entry.weekNumber === n && entry.weekday === weekday);
    const base = plan.baseWeek.find((entry) => entry.weekday === weekday);
    const session = override ? override.session : base ? { title: base.title, exercises: base.exercises } : null;
    days.push({ date: formatCalendarDay(date), weekday, session, isOverride: Boolean(override) });
  }
  return { weekNumber: n, startDate: formatCalendarDay(range.start), endDate: formatCalendarDay(range.end), days };
};

// Every exception must point to a week and a weekday that exist inside the dates (the last week may be partial).
const overridesFit = (start: Date, end: Date, overrides: readonly RoutineOverride[]): boolean =>
  overrides.every((entry) => {
    const range = weekRange(start, end, entry.weekNumber);
    if (!range) return false;
    for (let time = range.start.getTime(); time <= range.end.getTime(); time += DAY_MS) {
      if (weekdayOf(new Date(time)) === entry.weekday) return true;
    }
    return false;
  });

export { overridesFit, resolveWeek, totalDays, weekCount, weekRange, weekdayOf };
export type { WeekPlan };
