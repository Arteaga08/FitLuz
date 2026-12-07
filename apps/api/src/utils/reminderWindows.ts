import { REMINDER_TOLERANCE_MS } from '../config/reminders';
import type { ReminderRule } from '../config/reminders';
import { APP_TIMEZONE } from '../config/tracking';

const offsetOf = (rule: ReminderRule, leadMinutes: number): number =>
  rule.offsetMs === 'lead' ? leadMinutes * 60_000 : rule.offsetMs;

// How late a notice may still go out. The one "before the appointment" is useless once it started.
const lateWindowOf = (rule: ReminderRule, offsetMs: number): number =>
  rule.key === 'lead' ? Math.min(REMINDER_TOLERANCE_MS, offsetMs) : REMINDER_TOLERANCE_MS;

// The range of startAt (both ends included) for which a rule is due at `now`.
const startRangeFor = (rule: ReminderRule, now: Date, leadMinutes: number): { from: Date; to: Date } => {
  const offset = offsetOf(rule, leadMinutes);
  const to = now.getTime() + offset;
  return { from: new Date(to - lateWindowOf(rule, offset)), to: new Date(to) };
};

const isRuleDue = (rule: ReminderRule, startAt: Date, now: Date, leadMinutes: number): boolean => {
  const { from, to } = startRangeFor(rule, now, leadMinutes);
  return startAt >= from && startAt <= to;
};

const localHour = new Intl.DateTimeFormat('en-US', { timeZone: APP_TIMEZONE, hour: 'numeric', hourCycle: 'h23' });

// Due during the whole chosen hour, which is the same one-hour tolerance of the other notices.
const isDigestDue = (now: Date, hour: number): boolean => Number(localHour.format(now)) === hour;

export { isDigestDue, isRuleDue, startRangeFor };
