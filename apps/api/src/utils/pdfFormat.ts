import type { Weekday } from '@app/shared';
import { APP_TIMEZONE } from '../config/tracking';
import { parseCalendarDay, todayInZone } from './calendarDay';

// Everything printed in a PDF goes through here. Only characters the built-in Helvetica can draw.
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
  formatInstantDay,
  formatMoney,
  formatNumber,
};
