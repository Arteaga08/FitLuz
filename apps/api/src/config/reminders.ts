import type { CalendarEventKind, ReminderStatesDto } from '@app/shared';

// Fixed by design (not environment variables): these are product decisions, not deploy knobs.
type ReminderRuleKey = 'day_before' | 'two_hours' | 'lead' | 'task_start';
type ReminderField = keyof ReminderStatesDto;
type ReminderRule = Readonly<{
  key: ReminderRuleKey;
  // Where CalendarEvent.reminder records that this notice went out.
  field: ReminderField;
  kind: CalendarEventKind;
  // How long before startAt it is due. 'lead' = Settings.appointmentLeadMinutes.
  offsetMs: number | 'lead';
}>;

const HOUR_MS = 3_600_000;

const REMINDER_RULES: readonly ReminderRule[] = [
  { key: 'day_before', field: 'dayBeforeSentAt', kind: 'appointment', offsetMs: 24 * HOUR_MS },
  { key: 'two_hours', field: 'twoHoursSentAt', kind: 'appointment', offsetMs: 2 * HOUR_MS },
  { key: 'lead', field: 'leadSentAt', kind: 'appointment', offsetMs: 'lead' },
  { key: 'task_start', field: 'taskStartSentAt', kind: 'task', offsetMs: 0 },
];

const REMINDER_TOLERANCE_MS = HOUR_MS;
const SCHEDULER_INTERVAL_MS = 60_000;
const TELEGRAM_LINK_TTL_MS = 600_000;
const DIGEST_RUN_TTL_SECONDS = 1_209_600;
const DEFAULT_DIGEST_HOUR = 7;
const DEFAULT_LEAD_MINUTES = 30;
const DIGEST_HOUR_RANGE = { min: 0, max: 23 } as const;
const LEAD_MINUTES_RANGE = { min: 5, max: 120 } as const;
// generateToken(32): fits the 64 characters Telegram allows in ?start=.
const TELEGRAM_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const TELEGRAM_WEBHOOK_RATE_LIMIT = { windowMs: 60_000, limit: 60 } as const;

// Fixed greeting of the WhatsApp message: Settings shows it locked, so a saved template must start with it.
const WA_TEMPLATE_GREETING = 'Hola {nombre},';

const TELEGRAM_BODY_LIMIT = '64kb';
const TELEGRAM_MESSAGE_MAX = 4096;

// Every notice pending again: used when an event moves to another date.
const EMPTY_REMINDERS = { dayBeforeSentAt: null, twoHoursSentAt: null, leadSentAt: null, taskStartSentAt: null } as const;

export {
  DEFAULT_DIGEST_HOUR,
  DEFAULT_LEAD_MINUTES,
  DIGEST_HOUR_RANGE,
  DIGEST_RUN_TTL_SECONDS,
  EMPTY_REMINDERS,
  LEAD_MINUTES_RANGE,
  REMINDER_RULES,
  REMINDER_TOLERANCE_MS,
  SCHEDULER_INTERVAL_MS,
  TELEGRAM_BODY_LIMIT,
  TELEGRAM_LINK_TTL_MS,
  TELEGRAM_MESSAGE_MAX,
  TELEGRAM_TOKEN_PATTERN,
  TELEGRAM_WEBHOOK_RATE_LIMIT,
  WA_TEMPLATE_GREETING,
};
export type { ReminderField, ReminderRule, ReminderRuleKey };
