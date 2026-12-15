import type { PortalWeekDto } from '@app/shared';
import { addDays } from '@/lib/dates/calendar';

const DAYS_PER_WEEK = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / MS_PER_DAY;

/** First day of the plan and the last day its weeks can reach (the last week may be shorter than that). */
const planRange = ({ week, weekCount }: Pick<PortalWeekDto, 'week' | 'weekCount'>): { first: string; last: string } => {
  const first = addDays(week.startDate, -(week.weekNumber - 1) * DAYS_PER_WEEK);
  return { first, last: addDays(first, weekCount * DAYS_PER_WEEK - 1) };
};

/** The week of the plan a day falls in, or null when the day is outside the plan. */
const weekOfDay = (day: string, data: Pick<PortalWeekDto, 'week' | 'weekCount'>): number | null => {
  const { first, last } = planRange(data);
  if (day < first || day > last) return null;
  return Math.floor((dayNumber(day) - dayNumber(first)) / DAYS_PER_WEEK) + 1;
};

export { planRange, weekOfDay };
