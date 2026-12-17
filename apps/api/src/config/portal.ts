import type { PortalSummaryMetricKey } from '@app/shared';

// Patient access to the workout log. Fixed by design: changing these is a security decision, not a deploy knob.
const PORTAL_INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PORTAL_INVITATION_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
// Hard cap of one invitation when there is no later appointment in the agenda.
const PORTAL_ACCESS_MAX_MS = 60 * 24 * 60 * 60 * 1000;
// Sliding: after 7 days without use the PIN is asked again.
const PORTAL_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PORTAL_PIN_PATTERN = /^\d{6}$/;
// Recognized browsers per access. One more replaces the least recently used.
const PORTAL_MAX_DEVICES = 5;
// Consecutive failures. The access stays locked until she sends a new invitation.
const PORTAL_MAX_PIN_ATTEMPTS = 5;
// 5 failed attempts per 15 minutes per IP, like the owner login.
const PORTAL_RATE_LIMIT = { windowMs: 15 * 60 * 1000, limit: 5 };
// Opening the link page checks no PIN, so it has its own, wider budget of failures per IP.
const PORTAL_LINK_LOOKUP_RATE_LIMIT = { windowMs: 15 * 60 * 1000, limit: 30 };

// Own names and own path: the browser never sends them to the owner's routes.
const PORTAL_ACCESS_COOKIE = 'portal_access';
const PORTAL_REFRESH_COOKIE = 'portal_refresh';
const PORTAL_DEVICE_COOKIE = 'portal_device';
const PORTAL_COOKIE_PATH = '/api/v1/portal';

// "Mi resumen", in the order the screen shows them.
const PORTAL_SUMMARY_METRICS: readonly PortalSummaryMetricKey[] = [
  'weightKg',
  'bodyFatPct',
  'visceralFat',
  'bmi',
  'musclePct',
  'basalMetabolismKcal',
  'waistCm',
  'abdomenCm',
  'hipCm',
];

export {
  PORTAL_ACCESS_COOKIE,
  PORTAL_ACCESS_MAX_MS,
  PORTAL_COOKIE_PATH,
  PORTAL_DEVICE_COOKIE,
  PORTAL_INVITATION_TOKEN_PATTERN,
  PORTAL_INVITATION_TTL_MS,
  PORTAL_LINK_LOOKUP_RATE_LIMIT,
  PORTAL_MAX_DEVICES,
  PORTAL_MAX_PIN_ATTEMPTS,
  PORTAL_PIN_PATTERN,
  PORTAL_RATE_LIMIT,
  PORTAL_REFRESH_COOKIE,
  PORTAL_REFRESH_TTL_MS,
  PORTAL_SUMMARY_METRICS,
};
