import { EXERCISE_NOTES_MAX, REST_SECONDS_MAX, SETS_MAX } from '../config/plans';

// Conversion of routines saved before B10c-1 (`sets` + `reps` + `load` + a text `rest`). Pure functions: they keep
// every other field as it is, so they work on plan content and on raw template documents alike.
type Raw = Record<string, unknown>;

const SECONDS = '(?:s|seg|segs|segundos?|sec|")';
const MINUTES = "(?:m|min|mins|minutos?|')";
const SECONDS_ONLY = new RegExp(`^(\\d+)\\s*(${SECONDS})?$`);
const MINUTES_ONLY = new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*${MINUTES}$`);
const MINUTES_AND_SECONDS = new RegExp(`^(\\d+)\\s*(?:${MINUTES}|:)\\s*([0-5]?\\d)\\s*${SECONDS}?$`);
// Without a unit, 1 to 9 more likely means minutes than seconds.
const SMALLEST_BARE_SECONDS = 10;

const readSeconds = (text: string): number | null => {
  const seconds = SECONDS_ONLY.exec(text);
  if (seconds) {
    const value = Number(seconds[1]);
    return !seconds[2] && value > 0 && value < SMALLEST_BARE_SECONDS ? null : value;
  }
  const minutes = MINUTES_ONLY.exec(text);
  if (minutes) return Math.round(Number(minutes[1]!.replace(',', '.')) * 60);
  const both = MINUTES_AND_SECONDS.exec(text);
  return both ? Number(both[1]) * 60 + Number(both[2]) : null;
};

// Whole seconds within range, or null when the text cannot be read with certainty.
const parseRestSeconds = (text: string): number | null => {
  const normalized = text
    .trim()
    .toLowerCase()
    .replace(/[’′]/g, "'")
    .replace(/[”″]|''/g, '"')
    .replace(/\.$/, '');
  const value = readSeconds(normalized);
  return value !== null && Number.isInteger(value) && value <= REST_SECONDS_MAX ? value : null;
};

const asText = (value: unknown): string => (typeof value === 'string' ? value : '');

// A rest that cannot be read stays in the note; a full note is shortened to make room for it.
const withRestNote = (notes: string, rest: string): string => {
  const line = `Descanso: ${rest}`;
  if (!notes) return line;
  const suffix = ` · ${line}`;
  return `${notes.slice(0, EXERCISE_NOTES_MAX - suffix.length)}${suffix}`;
};

const upgradeExercise = (exercise: Raw): Raw => {
  if (Array.isArray(exercise.series)) return exercise;
  const { sets, reps, load, rest, notes, ...kept } = exercise;
  if (typeof sets !== 'number') throw new Error('Unknown exercise shape');
  const restText = asText(rest).trim();
  const seconds = parseRestSeconds(restText);
  const count = Math.min(Math.max(Math.trunc(sets), 1), SETS_MAX);
  return {
    ...kept,
    series: Array.from({ length: count }, () => ({ type: 'working', reps: asText(reps), load: asText(load) })),
    rest: seconds,
    notes: restText && seconds === null ? withRestNote(asText(notes), restText) : asText(notes),
  };
};

// `changed` is false when everything already had the new shape, so running the conversion again writes nothing.
const upgradeRoutine = ({ baseWeek, overrides = [] }: { baseWeek: unknown; overrides?: unknown }) => {
  let changed = false;
  const upgradeSession = (session: Raw): Raw => ({
    ...session,
    exercises: (session.exercises as Raw[]).map((exercise) => {
      const next = upgradeExercise(exercise);
      if (next !== exercise) changed = true;
      return next;
    }),
  });
  const nextBaseWeek = (baseWeek as Raw[]).map(upgradeSession);
  const nextOverrides = (overrides as Raw[]).map((entry) => ({
    ...entry,
    session: entry.session ? upgradeSession(entry.session as Raw) : null,
  }));
  return { baseWeek: nextBaseWeek, overrides: nextOverrides, changed };
};

export { parseRestSeconds, upgradeRoutine };
