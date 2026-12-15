import { DURATION_SECONDS_MAX } from '@/lib/library/duration';

const STOPWATCH_STEP_SECONDS = 15;

/** Whole seconds counted: what was adjusted by hand plus what has run since it started. Never negative or past two hours. */
const elapsedSeconds = (adjusted: number, startedAt: number, now: number): number =>
  Math.min(DURATION_SECONDS_MAX, Math.max(0, adjusted + Math.floor((now - startedAt) / 1000)));

/** The hand adjustment that makes the count read `delta` seconds more (or less) than it does now. */
const adjustedAfter = (adjusted: number, startedAt: number, now: number, delta: number): number => {
  const running = Math.floor((now - startedAt) / 1000);
  return Math.min(DURATION_SECONDS_MAX - running, Math.max(-running, adjusted + delta));
};

export { STOPWATCH_STEP_SECONDS, adjustedAfter, elapsedSeconds };
