// Calendar days as YYYY-MM-DD. Math runs in UTC so no time zone or daylight saving can move a day.
const pad = (value: number) => String(value).padStart(2, '0');

const toIso = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const fromUtc = (year: number, month: number, day: number) => new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);

const parts = (iso: string) => {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number);
  return { year, month: month - 1, day };
};

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

const addDays = (iso: string, amount: number) => {
  const { year, month, day } = parts(iso);
  return fromUtc(year, month, day + amount);
};

const addMonths = (iso: string, amount: number) => {
  const { year, month, day } = parts(iso);
  const target = new Date(Date.UTC(year, month + amount, 1));
  const last = daysInMonth(target.getUTCFullYear(), target.getUTCMonth());
  return fromUtc(target.getUTCFullYear(), target.getUTCMonth(), Math.min(day, last));
};

const clampIso = (iso: string, min: string, max: string) => (iso < min ? min : iso > max ? max : iso);

// 0 is Monday: the week of the app starts there.
const weekday = (iso: string) => {
  const { year, month, day } = parts(iso);
  return (new Date(Date.UTC(year, month, day)).getUTCDay() + 6) % 7;
};

const monthGrid = (iso: string): (string | null)[][] => {
  const { year, month } = parts(iso);
  const days: (string | null)[] = Array.from({ length: weekday(fromUtc(year, month, 1)) }, () => null);
  for (let day = 1; day <= daysInMonth(year, month); day += 1) days.push(fromUtc(year, month, day));
  while (days.length % 7 !== 0) days.push(null);
  return Array.from({ length: days.length / 7 }, (_, week) => days.slice(week * 7, week * 7 + 7));
};

export { addDays, addMonths, clampIso, monthGrid, parts, toIso, weekday };
