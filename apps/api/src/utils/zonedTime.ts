import { formatCalendarDay, parseCalendarDay } from './calendarDay';

// How far a time zone is from UTC at a given instant, in milliseconds (negative west of Greenwich).
const offsetAt = (instant: Date, timeZone: string): number => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(instant);
  const value = (type: string): number => Number(parts.find((part) => part.type === type)?.value);
  const asUtc = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second'));
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
};

// The instant at which a calendar day (YYYY-MM-DD) starts in a time zone. Returns null for a day that does not exist.
// The offset is looked up, never assumed: it can differ between the start of the day and the guess (daylight saving).
const zonedDayStartUtc = (day: string, timeZone: string): Date | null => {
  const midnightUtc = parseCalendarDay(day);
  if (!midnightUtc) return null;
  const first = new Date(midnightUtc.getTime() - offsetAt(midnightUtc, timeZone));
  return new Date(midnightUtc.getTime() - offsetAt(first, timeZone));
};

const addCalendarDays = (day: string, days: number): string => {
  const date = parseCalendarDay(day);
  if (!date) throw new Error(`Invalid calendar day: ${day}`);
  return formatCalendarDay(new Date(date.getTime() + days * 24 * 60 * 60 * 1000));
};

export { addCalendarDays, zonedDayStartUtc };
