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
const PATIENT_PDF_EVOLUTION_MAX = 12;
// Rendering is CPU work: one shared budget for the three PDF routes.
const PDF_RATE_LIMIT = { windowMs: 15 * 60 * 1000, limit: 20 };
const LOGO_FETCH_TIMEOUT_MS = 5000;
const LOGO_MAX_BYTES = 2 * 1024 * 1024;
const LOGO_HOST = 'res.cloudinary.com';

export { LOGO_FETCH_TIMEOUT_MS, LOGO_HOST, LOGO_MAX_BYTES, PATIENT_PDF_EVOLUTION_MAX, PATIENT_PDF_METRICS, PDF_RATE_LIMIT };
