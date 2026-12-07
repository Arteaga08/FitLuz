import { APP_TIMEZONE } from '../config/tracking';

const timeFormat = new Intl.DateTimeFormat('es-MX', {
  timeZone: APP_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const dayFormat = new Intl.DateTimeFormat('es-MX', { timeZone: APP_TIMEZONE, weekday: 'long', day: 'numeric', month: 'long' });

// "10:00"
const formatLocalTime = (instant: Date): string => timeFormat.format(instant);

// "viernes 4 de diciembre" (es-MX puts a comma after the weekday).
const formatLocalDay = (instant: Date): string => dayFormat.format(instant).replace(',', '');

export { formatLocalDay, formatLocalTime };
