const dayFormat = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
const monthFormat = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric' });

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const formatDayTitle = (date: Date) => capitalize(dayFormat.format(date).replace(',', ''));

const formatMonthTitle = (date: Date) => capitalize(monthFormat.format(date));

// Calendar days (birth date) are read in UTC; instants are read in the time zone of the practice.
const TIME_ZONE = 'America/Mexico_City';
const longDayFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortDayFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', timeZone: TIME_ZONE });
const instantDayFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TIME_ZONE });
const instantWeekdayFormat = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TIME_ZONE });
const timeFormat = new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TIME_ZONE });

const compactDayFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const weekdayFormat = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const dayMonthFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const compactDayMonthFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** "1 de diciembre" from YYYY-MM-DD. */
const formatCalendarDayMonth = (iso: string) => dayMonthFormat.format(new Date(`${iso}T00:00:00Z`));
/** "1 dic", for table headers and chart axes. */
const formatCompactDayMonth = (iso: string) => compactDayMonthFormat.format(new Date(`${iso}T00:00:00Z`));
/** "14 de marzo de 1994" from YYYY-MM-DD. */
const formatCalendarDay = (iso: string) => longDayFormat.format(new Date(`${iso}T00:00:00Z`));
/** "14 mar 1994", for narrow columns. */
const formatCompactDay = (iso: string) => compactDayFormat.format(new Date(`${iso}T00:00:00Z`));
/** "29 de diciembre" from an instant. */
const formatDayMonth = (instant: string) => shortDayFormat.format(new Date(instant));
/** "3 de noviembre de 2026, 18:42" from an instant. */
const formatInstant = (instant: string) => {
  const date = new Date(instant);
  return `${instantDayFormat.format(date)}, ${timeFormat.format(date)}`;
};
/** "martes 8 de diciembre" from YYYY-MM-DD. */
const formatCalendarWeekday = (iso: string) => weekdayFormat.format(new Date(`${iso}T00:00:00Z`)).replace(',', '');
/** "Martes 29 de diciembre" for an instant, in the practice's time zone. */
const formatInstantWeekday = (instant: string) => capitalize(instantWeekdayFormat.format(new Date(instant)).replace(',', ''));
/** "11:05" from an instant. */
const formatTime = (instant: string) => timeFormat.format(new Date(instant));
const formatPublishedDay = (instant: string) => instantDayFormat.format(new Date(instant));

export {
  formatCalendarDay,
  formatCalendarWeekday,
  formatCalendarDayMonth,
  formatCompactDay,
  formatCompactDayMonth,
  formatDayMonth,
  formatDayTitle,
  formatInstant,
  formatInstantWeekday,
  formatMonthTitle,
  formatPublishedDay,
  formatTime,
};
