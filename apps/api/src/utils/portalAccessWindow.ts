import { PORTAL_ACCESS_MAX_MS } from '../config/portal';
import { APP_TIMEZONE } from '../config/tracking';
import { todayInZone } from './calendarDay';
import { addCalendarDays, zonedDayStartUtc } from './zonedTime';

// Midnight (app time zone) of the day after the one the instant falls on.
const startOfNextDay = (instant: Date): Date =>
  zonedDayStartUtc(addCalendarDays(todayInZone(instant, APP_TIMEZONE), 1), APP_TIMEZONE) as Date;

// Only appointments from the day after the invitation end it: today's consultation is the one that created it.
const nextAppointmentFloor = (issuedAt: Date): Date => startOfNextDay(issuedAt);

// The access lasts through the whole day of the next appointment, never longer than the cap.
const computeAccessExpiry = (issuedAt: Date, nextAppointmentAt: Date | null): Date => {
  const cap = new Date(issuedAt.getTime() + PORTAL_ACCESS_MAX_MS);
  if (!nextAppointmentAt) return cap;
  const dayEnd = startOfNextDay(nextAppointmentAt);
  return dayEnd < cap ? dayEnd : cap;
};

export { computeAccessExpiry, nextAppointmentFloor };
