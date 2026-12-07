import { describe, expect, it } from 'vitest';
import { REMINDER_RULES } from '../../src/config/reminders';
import type { ReminderRuleKey } from '../../src/config/reminders';
import { isDigestDue, isRuleDue, startRangeFor } from '../../src/utils/reminderWindows';

const MINUTE = 60_000;
const START = new Date('2026-12-10T16:00:00.000Z');

const rule = (key: ReminderRuleKey) => REMINDER_RULES.find((candidate) => candidate.key === key)!;
const before = (minutes: number) => new Date(START.getTime() - minutes * MINUTE);
const due = (key: ReminderRuleKey, minutesBefore: number, lead = 30) => isRuleDue(rule(key), START, before(minutesBefore), lead);

describe('isRuleDue', () => {
  it.each<[ReminderRuleKey, number, boolean, number]>([
    ['day_before', 24 * 60 + 1, false, 30],
    ['day_before', 24 * 60, true, 30],
    ['day_before', 23 * 60 + 1, true, 30],
    ['day_before', 23 * 60 - 1, false, 30],
    // Rescheduled to 10 hours from now: the 24 h notice is gone, the 2 h one still comes.
    ['day_before', 10 * 60, false, 30],
    ['two_hours', 10 * 60, false, 30],
    ['two_hours', 120, true, 30],
    ['two_hours', 90, true, 30],
    ['two_hours', 59, false, 30],
    ['lead', 31, false, 30],
    ['lead', 30, true, 30],
    ['lead', 0, true, 30],
    ['lead', -1, false, 30],
    ['lead', 11, false, 10],
    ['lead', 10, true, 10],
    ['lead', -1, false, 10],
    ['lead', 120, true, 120],
    ['lead', 59, false, 120],
    ['task_start', 1, false, 30],
    ['task_start', 0, true, 30],
    ['task_start', -59, true, 30],
    ['task_start', -60, true, 30],
    ['task_start', -61, false, 30],
  ])('%s at %i minutes before the start is %s (lead %i)', (key, minutes, expected, lead) => {
    expect(due(key, minutes, lead)).toBe(expected);
  });
});

describe('startRangeFor', () => {
  it.each(REMINDER_RULES.map((candidate) => candidate.key))('matches isRuleDue on both edges: %s', (key) => {
    const now = new Date('2026-12-09T12:00:00.000Z');
    const { from, to } = startRangeFor(rule(key), now, 30);
    expect(isRuleDue(rule(key), from, now, 30)).toBe(true);
    expect(isRuleDue(rule(key), to, now, 30)).toBe(true);
    expect(isRuleDue(rule(key), new Date(from.getTime() - 1), now, 30)).toBe(false);
    expect(isRuleDue(rule(key), new Date(to.getTime() + 1), now, 30)).toBe(false);
  });
});

describe('isDigestDue', () => {
  // Mexico City is UTC-6 all year.
  it.each<[string, number, boolean]>([
    ['2026-12-10T12:59:00Z', 7, false],
    ['2026-12-10T13:00:00Z', 7, true],
    ['2026-12-10T13:59:00Z', 7, true],
    ['2026-12-10T14:00:00Z', 7, false],
    ['2026-12-10T06:00:00Z', 0, true],
    ['2026-12-10T05:59:00Z', 0, false],
    ['2026-12-11T05:00:00Z', 23, true],
    ['2026-12-11T06:00:00Z', 23, false],
  ])('%s with hour %i is %s', (now, hour, expected) => {
    expect(isDigestDue(new Date(now), hour)).toBe(expected);
  });
});
