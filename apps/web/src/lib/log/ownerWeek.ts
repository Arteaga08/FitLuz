import type { OwnerRoutineDto, Weekday } from '@app/shared';
import { addDays, weekday as weekdayIndex } from '@/lib/dates/calendar';
import { WEEKDAYS } from '@/lib/plans/weekdays';

const DAYS_PER_WEEK = 7;

/** "mon" to "sun" for a calendar day (YYYY-MM-DD). */
const weekdayOf = (iso: string): Weekday => WEEKDAYS[weekdayIndex(iso)] as Weekday;

/** The routines that fall on a day, by the weekdays she picked for them; they keep her order. */
const routinesOn = <T extends Pick<OwnerRoutineDto, 'weekdays'>>(routines: T[], iso: string): T[] => {
  const day = weekdayOf(iso);
  return routines.filter((routine) => routine.weekdays.includes(day));
};

/** Monday of the week a day falls in. */
const weekStart = (iso: string): string => addDays(iso, -weekdayIndex(iso));

/** The seven days of the week (Monday to Sunday) a day falls in. */
const weekDays = (iso: string): string[] => {
  const first = weekStart(iso);
  return Array.from({ length: DAYS_PER_WEEK }, (_, index) => addDays(first, index));
};

export { routinesOn, weekDays, weekStart, weekdayOf };
