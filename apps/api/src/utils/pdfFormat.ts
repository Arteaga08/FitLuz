import type { Weekday } from '@app/shared';
import { APP_TIMEZONE } from '../config/tracking';
import { parseCalendarDay, todayInZone } from './calendarDay';

// Everything printed in a PDF goes through here. The bundled Barlow draws Latin text but no emojis.
const EMPTY_VALUE = '—';
const WEEKDAY_ORDER: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const WEEKDAY_LABELS: Record<Weekday, string> = {
  mon: 'Lunes',
  tue: 'Martes',
  wed: 'Miércoles',
  thu: 'Jueves',
  fri: 'Viernes',
  sat: 'Sábado',
  sun: 'Domingo',
};

const numberFormat = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });
const moneyFormat = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const dayFormat = new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });

const formatNumber = (value: number): string => numberFormat.format(value);

const formatChange = (diff: number): string => {
  const rounded = Math.round(diff * 100) / 100;
  if (rounded === 0) return 'Sin cambio';
  return `${rounded > 0 ? '+' : '-'}${formatNumber(Math.abs(rounded))}`;
};

// A calendar day (YYYY-MM-DD) is read as UTC so it never moves to the previous day.
const formatDay = (day: string): string => dayFormat.format(parseCalendarDay(day) as Date).replace('.', '');

const formatInstantDay = (iso: string): string => formatDay(todayInZone(new Date(iso), APP_TIMEZONE));

const formatMoney = (cents: number): string => moneyFormat.format(cents / 100);

// "9 nov", for table headers where the year is already on the page.
const formatShortDay = (day: string): string => formatDay(day).replace(/ \d{4}$/, '');

const formatHeight = (cm: number): string => `${(cm / 100).toFixed(2)} m`;

// The only fractions people type that Barlow lacks.
const printable = (text: string): string => text.replaceAll('⅓', '1/3').replaceAll('⅔', '2/3');

// Rest between sets, from whole seconds. null = not said, so nothing is printed.
const formatRest = (seconds: number | null): string => {
  if (seconds === null) return '';
  if (seconds === 0) return 'sin descanso';
  const minutes = Math.floor(seconds / 60);
  const parts = [minutes && `${minutes} min`, seconds % 60 && `${seconds % 60} s`].filter(Boolean);
  return `desc. ${parts.join(' ')}`;
};

// Target time of a set from whole seconds: "45 s", "5 min" or "1 min 30 s".
const formatDuration = (seconds: number): string => {
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  return seconds % 60 === 0 ? `${minutes} min` : `${minutes} min ${seconds % 60} s`;
};

// Both are YYYY-MM-DD: one year less while the birthday has not arrived.
const ageOn = (birthDate: string, today: string): number =>
  Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (today.slice(5) < birthDate.slice(5) ? 1 : 0);

export {
  EMPTY_VALUE,
  WEEKDAY_LABELS,
  WEEKDAY_ORDER,
  ageOn,
  formatChange,
  formatDay,
  formatDuration,
  formatHeight,
  formatInstantDay,
  formatMoney,
  formatNumber,
  formatRest,
  formatShortDay,
  printable,
};
