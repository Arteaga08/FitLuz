type DurationUnit = 'seg' | 'min';

/** Longest target time of one set: two hours, as in the API. */
const DURATION_SECONDS_MAX = 7200;

/** What is shown to read it: "45 s", "5 min" or "1 min 30 s". */
const formatDuration = (seconds: number): string => {
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  return seconds % 60 === 0 ? `${minutes} min` : `${minutes} min ${seconds % 60} s`;
};

/** Whole minutes show as minutes, everything else as seconds. */
const unitOf = (seconds: number | null): DurationUnit => (seconds !== null && seconds >= 60 && seconds % 60 === 0 ? 'min' : 'seg');

/** The number typed in the field for those seconds, in the given unit. */
const amountOf = (seconds: number | null, unit: DurationUnit): string =>
  seconds === null ? '' : String(unit === 'min' ? seconds / 60 : seconds);

/** "45" seconds or "1.5" minutes (a comma works too) to whole seconds. Empty, invalid or beyond two hours: null. */
const parseDuration = (amount: string, unit: DurationUnit): number | null => {
  const value = amount.trim().replace(',', '.');
  // Seconds are whole; minutes may carry decimals (1.5 min).
  if (!(unit === 'min' ? /^\d{1,3}(\.\d{1,2})?$/ : /^\d{1,4}$/).test(value)) return null;
  const seconds = Math.round(Number(value) * (unit === 'min' ? 60 : 1));
  return seconds <= DURATION_SECONDS_MAX ? seconds : null;
};

export { DURATION_SECONDS_MAX, amountOf, formatDuration, parseDuration, unitOf };
export type { DurationUnit };
