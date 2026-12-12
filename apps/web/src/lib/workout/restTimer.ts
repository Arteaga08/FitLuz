const DEFAULT_REST_SECONDS = 90;
const REST_STEP_SECONDS = 15;

/** The rest the plan asks for; 0 is a real rest (a superset) and is kept. */
const restFor = (rest: number | null): number => rest ?? DEFAULT_REST_SECONDS;

const adjustSeconds = (seconds: number, delta: number): number => Math.max(0, seconds + delta);

/** "1:30". */
const formatClock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export { DEFAULT_REST_SECONDS, REST_STEP_SECONDS, adjustSeconds, formatClock, restFor };
