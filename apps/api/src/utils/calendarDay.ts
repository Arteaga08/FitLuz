const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// A calendar day (YYYY-MM-DD) is stored as midnight UTC so it sorts and compares as a plain date.
// Returns null for malformed input and for days that do not exist (2026-02-30).
const parseCalendarDay = (input: string): Date | null => {
  const match = DAY_PATTERN.exec(input);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid ? date : null;
};

const formatCalendarDay = (date: Date): string => date.toISOString().slice(0, 10);

// The calendar day it is right now in a time zone (en-CA formats as YYYY-MM-DD).
const todayInZone = (now: Date, timeZone: string): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

export { formatCalendarDay, parseCalendarDay, todayInZone };
