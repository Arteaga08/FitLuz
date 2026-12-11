// The practice is in Mexico City: instants are read and written in its time zone, whatever the computer says.
const ZONE = 'America/Mexico_City';

const format = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/** Day (YYYY-MM-DD) and time (HH:mm) of an instant in the practice. */
const zonedParts = (instant: string | Date) => {
  const values: Record<string, string> = {};
  for (const part of format.formatToParts(new Date(instant))) values[part.type] = part.value;
  return { day: `${values.year}-${values.month}-${values.day}`, time: `${values.hour}:${values.minute}` };
};

const offsetMinutes = (instant: number) => {
  const { day, time } = zonedParts(new Date(instant));
  return (Date.parse(`${day}T${time}:00Z`) - instant) / 60_000;
};

const pad = (value: number) => String(value).padStart(2, '0');

/** "2026-12-10T11:30-06:00", the shape the API asks for. */
const toZonedInstant = (day: string, time: string) => {
  const wall = Date.parse(`${day}T${time}:00Z`);
  // The second pass settles the days when the offset changes.
  const offset = offsetMinutes(wall - offsetMinutes(wall) * 60_000);
  const size = Math.abs(offset);
  return `${day}T${time}${offset < 0 ? '-' : '+'}${pad(Math.floor(size / 60))}:${pad(size % 60)}`;
};

export { toZonedInstant, zonedParts };
