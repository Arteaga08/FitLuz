import type { BuiltinMetricKey } from '@app/shared';

// What the patient sees as progress, in this order. The full set of metrics lives in the history PDF.
const PATIENT_PDF_METRICS: readonly BuiltinMetricKey[] = [
  'weightKg',
  'bmi',
  'bodyFatPct',
  'muscleMassKg',
  'visceralFat',
  'basalMetabolismKcal',
  'dailyCaloriesKcal',
];
// Used while the practitioner has not chosen her own color.
const DEFAULT_ACCENT_COLOR = '#1f4fd8';
// Rendering is CPU work: one shared budget for the three PDF routes.
const PDF_RATE_LIMIT = { windowMs: 15 * 60 * 1000, limit: 20 };
const LOGO_FETCH_TIMEOUT_MS = 5000;
const LOGO_MAX_BYTES = 2 * 1024 * 1024;
const LOGO_HOST = 'res.cloudinary.com';

// Home: how many pending charges are listed, and which plans count as "to renew".
const OVERVIEW_CHARGES_LIMIT = 10;
const PLAN_RENEWAL_WINDOW_DAYS = 7;
const PLANS_TO_RENEW_MAX = 50;

// Rendering blocks the server: about a year of weekly records. The CSV export keeps everything.
const TRACKING_PDF_MAX_RECORDS = 52;

export {
  TRACKING_PDF_MAX_RECORDS,
  DEFAULT_ACCENT_COLOR,
  LOGO_FETCH_TIMEOUT_MS,
  LOGO_HOST,
  LOGO_MAX_BYTES,
  OVERVIEW_CHARGES_LIMIT,
  PATIENT_PDF_METRICS,
  PDF_RATE_LIMIT,
  PLANS_TO_RENEW_MAX,
  PLAN_RENEWAL_WINDOW_DAYS,
};
