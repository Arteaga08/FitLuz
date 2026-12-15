import type { WorkoutExercise, WorkoutLogDto, WorkoutSet } from '@app/shared';
import { formatTime } from '@/lib/dates/format';
import { formatDuration } from '@/lib/library/duration';
import { messages } from '@/lib/messages/es-MX';
import { formatWeight, type WeightUnit } from './weightUnit';

const text = messages.records;

type LogDay<T extends { date: string } = WorkoutLogDto> = { date: string; logs: T[] };

/**
 * The server answers newest first. Days keep that order; inside a day the sessions go in the order they were
 * started (the same day can hold several), which is the server order read backwards.
 */
const groupByDay = <T extends { date: string }>(logs: T[]): LogDay<T>[] => {
  const days: LogDay<T>[] = [];
  for (const log of logs) {
    const day = days.find((item) => item.date === log.date);
    if (day) day.logs.unshift(log);
    else days.push({ date: log.date, logs: [log] });
  }
  return days;
};

/** The sessions of one day, in the order they were started. */
const logsOn = <T extends { date: string }>(logs: T[], date: string): T[] => logs.filter((log) => log.date === date).reverse();

const minutesLabel = (minutes: number): string => {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest === 0 ? `${Math.floor(minutes / 60)} h` : `${Math.floor(minutes / 60)} h ${rest} min`;
};

/** "17:05 a 17:57 · 52 min". Null when no set was ticked, so there is no time to tell. */
const sessionTimes = (log: Pick<WorkoutLogDto, 'startedAt' | 'finishedAt' | 'summary'>): string | null => {
  if (!log.startedAt || !log.finishedAt) return null;
  const range = text.timeRange(formatTime(log.startedAt), formatTime(log.finishedAt));
  const { durationMinutes } = log.summary;
  return durationMinutes === null ? range : `${range} · ${minutesLabel(durationMinutes)}`;
};

const setText = (set: Pick<WorkoutSet, 'reps' | 'weightKg' | 'durationSeconds'>, measure: WorkoutExercise['measure'], unit: WeightUnit): string => {
  if (measure === 'time') return set.durationSeconds === undefined ? '' : formatDuration(set.durationSeconds);
  if (set.reps === undefined) return '';
  return set.weightKg === undefined ? String(set.reps) : `${set.reps} × ${formatWeight(set.weightKg, unit)}`;
};

/** "10 × 30 kg, 9 × 30 kg" or "45 s, 40 s": the sets she did, as she wrote them. */
const setsLine = (exercise: { measure: WorkoutExercise['measure']; sets: (Pick<WorkoutSet, 'done' | 'reps' | 'weightKg' | 'durationSeconds'>)[] }, unit: WeightUnit = 'kg'): string =>
  exercise.sets
    .filter((set) => set.done)
    .map((set) => setText(set, exercise.measure, unit))
    .filter((item) => item !== '')
    .join(', ');

export { groupByDay, logsOn, sessionTimes, setsLine, setText };
export type { LogDay };
