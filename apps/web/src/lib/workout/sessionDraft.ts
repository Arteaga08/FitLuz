import type { ExerciseMeasure, RoutineExercise, RoutineSession, RoutineSet, SetType, WorkoutExercise, WorkoutLogDto, WorkoutSet } from '@app/shared';
import { formatDuration } from '@/lib/library/duration';
import { messages } from '@/lib/messages/es-MX';

const text = messages.workout.plan;

const MAX_REPS = 1000;
const MAX_WEIGHT_KG = 1000;
const MAX_RIR = 5;

type SetDraft = {
  /** Missing until the server has saved the set. */
  id?: string;
  type: SetType;
  /** A time set takes a duration and RER; the others, reps, weight and RER. */
  measure: ExerciseMeasure;
  extra: boolean;
  done: boolean;
  /** As typed. Until she edits or ticks the set, reps and weight are only the suggestion of the plan. */
  reps: string;
  weightKg: string;
  /** Whole seconds of a time set; null = nothing yet. Until she edits or ticks it, it is the target of the plan. */
  durationSeconds: number | null;
  rir: string;
  note: string;
  edited: boolean;
  /** What the plan says when it is not a number ("8-12", "banda roja"). */
  hintReps: string;
  hintLoad: string;
  coachComment?: string | undefined;
};

type ExerciseDraft = {
  id?: string;
  exerciseId: string;
  name: string;
  measure: ExerciseMeasure;
  /** Seconds of rest of the plan; null = not said. */
  rest: number | null;
  /** The note of the plan for this exercise. */
  hint: string;
  planSets: RoutineSet[];
  note: string;
  coachComment?: string | undefined;
  sets: SetDraft[];
};

type SessionDraft = {
  /** The day of the plan whose routine this is (YYYY-MM-DD). */
  sessionDay: string;
  title: string;
  version: number;
  exercises: ExerciseDraft[];
};

type SaveSetBody = { id?: string; reps?: number; weightKg?: number; durationSeconds?: number; rir?: number; done: boolean; note?: string };
type SaveExerciseBody = { id?: string; exerciseId: string; note?: string; sets: SaveSetBody[] };
type SaveWorkoutBody = { version: number; sessionDay: string; exercises: SaveExerciseBody[] };

const NUMBER = /^\d+([.,]\d+)?$/;

const suggestion = (value: string): string => (NUMBER.test(value.trim()) ? value.trim().replace(',', '.') : '');
const hint = (value: string): string => (value.trim() !== '' && suggestion(value) === '' ? value.trim() : '');

const planSet = (planned: RoutineSet, measure: ExerciseMeasure): SetDraft => ({
  type: planned.type,
  measure,
  extra: false,
  done: false,
  reps: measure === 'time' ? '' : suggestion(planned.reps),
  weightKg: measure === 'time' ? '' : suggestion(planned.load),
  durationSeconds: measure === 'time' ? planned.durationSeconds : null,
  rir: '',
  note: '',
  edited: false,
  hintReps: measure === 'time' ? '' : hint(planned.reps),
  hintLoad: measure === 'time' ? '' : hint(planned.load),
});

const exerciseFromPlan = (planned: RoutineExercise): ExerciseDraft => ({
  exerciseId: planned.exerciseId,
  name: planned.nameSnapshot,
  measure: planned.measure,
  rest: planned.rest,
  hint: planned.notes,
  planSets: planned.series,
  note: '',
  sets: planned.series.map((set) => planSet(set, planned.measure)),
});

const logSet = (saved: WorkoutSet, planned: RoutineSet | undefined, measure: ExerciseMeasure): SetDraft => {
  const edited = saved.done || saved.reps !== undefined || saved.weightKg !== undefined || saved.durationSeconds !== undefined;
  const base = planSet(planned ?? { type: saved.type, reps: '', load: '', durationSeconds: null }, measure);
  return {
    ...base,
    id: saved.id,
    type: saved.type,
    extra: saved.extra,
    done: saved.done,
    // A set with nothing typed keeps offering the plan.
    reps: edited ? String(saved.reps ?? '') : base.reps,
    weightKg: edited ? String(saved.weightKg ?? '') : base.weightKg,
    durationSeconds: edited ? (saved.durationSeconds ?? null) : base.durationSeconds,
    rir: saved.rir === undefined ? '' : String(saved.rir),
    note: saved.note ?? '',
    edited,
    coachComment: saved.coachComment,
  };
};

const exerciseFromLog = (saved: WorkoutExercise, planned: RoutineExercise | undefined): ExerciseDraft => {
  // The sets that are not extra are the ones of the plan, in order.
  const planSets = planned?.series ?? [];
  let position = 0;
  return {
    id: saved.id,
    exerciseId: saved.exerciseId,
    name: saved.nameSnapshot,
    // What the log was saved with, as the server answers it.
    measure: saved.measure,
    rest: planned?.rest ?? null,
    hint: planned?.notes ?? '',
    planSets,
    note: saved.note ?? '',
    coachComment: saved.coachComment,
    sets: saved.sets.map((set) => logSet(set, set.extra ? undefined : planSets[position++], saved.measure)),
  };
};

// version: the one of a log that exists for another session of the same day, so the save is not taken as stale.
type BuildInput = { sessionDay: string; session: RoutineSession | null; log: WorkoutLogDto | null; version?: number };

/** The day as the screen shows it: what was saved, plus what the plan still asks for. */
const buildDraft = ({ sessionDay, session, log, version = 0 }: BuildInput): SessionDraft => {
  const planned = new Map((session?.exercises ?? []).map((exercise) => [exercise.exerciseId, exercise]));
  if (!log) {
    return { sessionDay, title: session?.title ?? '', version, exercises: (session?.exercises ?? []).map(exerciseFromPlan) };
  }
  const logged = log.exercises.map((exercise) => exerciseFromLog(exercise, planned.get(exercise.exerciseId)));
  const loggedIds = new Set(log.exercises.map((exercise) => exercise.exerciseId));
  const missing = (session?.exercises ?? []).filter((exercise) => !loggedIds.has(exercise.exerciseId)).map(exerciseFromPlan);
  return { sessionDay, title: log.sessionTitle, version: log.version, exercises: [...logged, ...missing] };
};

// A keystroke that would not be a valid value gives null and is ignored.
const sanitizeReps = (value: string): string | null => {
  if (value === '') return '';
  if (!/^\d{1,4}$/.test(value) || Number(value) > MAX_REPS) return null;
  return String(Number(value));
};

const sanitizeWeight = (value: string): string | null => {
  const normal = value.replace(',', '.');
  if (normal === '') return '';
  if (!/^\d{1,4}(\.\d{0,2})?$/.test(normal) || Number(normal) > MAX_WEIGHT_KG) return null;
  return normal;
};

const sanitizeRir = (value: string): string | null => {
  if (value === '') return '';
  return /^\d$/.test(value) && Number(value) <= MAX_RIR ? value : null;
};

const SANITIZERS = { reps: sanitizeReps, weightKg: sanitizeWeight, rir: sanitizeRir } as const;

type SessionAction =
  | { type: 'setField'; exercise: number; set: number; field: keyof typeof SANITIZERS; value: string }
  | { type: 'setDuration'; exercise: number; set: number; seconds: number | null }
  | { type: 'toggleDone'; exercise: number; set: number }
  | { type: 'addSet'; exercise: number }
  | { type: 'removeExtraSet'; exercise: number }
  | { type: 'setSetNote'; exercise: number; set: number; note: string }
  | { type: 'setExerciseNote'; exercise: number; note: string };

const exerciseFinished = (exercise: ExerciseDraft): boolean => exercise.sets.length > 0 && exercise.sets.every((set) => set.done);

/** Ticked, with its numbers (reps and weight, or the time) and RER: what a set needs before the day can be finished. */
const setComplete = (set: SetDraft): boolean =>
  set.done && set.rir !== '' && (set.measure === 'time' ? set.durationSeconds !== null : set.reps !== '' && set.weightKg !== '');

/** How many sets still lack the tick or one of the three numbers. */
const incompleteCount = (draft: SessionDraft): number =>
  draft.exercises.reduce((total, exercise) => total + exercise.sets.filter((set) => !setComplete(set)).length, 0);

const sessionComplete = (draft: SessionDraft): boolean => draft.exercises.length > 0 && incompleteCount(draft) === 0;

const newExtraSet = (last: SetDraft | undefined, measure: ExerciseMeasure): SetDraft => ({
  type: 'working',
  measure,
  extra: true,
  done: false,
  reps: last?.reps ?? '',
  weightKg: last?.weightKg ?? '',
  durationSeconds: last?.durationSeconds ?? null,
  rir: '',
  note: '',
  edited: false,
  hintReps: '',
  hintLoad: '',
});

// Returns the same state when the action changes nothing, so React does not paint again.
const sessionReducer = (state: SessionDraft, action: SessionAction): SessionDraft => {
  const current = state.exercises[action.exercise];
  if (!current) return state;
  const withExercise = (change: (exercise: ExerciseDraft) => ExerciseDraft): SessionDraft => ({
    ...state,
    exercises: state.exercises.map((exercise, index) => (index === action.exercise ? change(exercise) : exercise)),
  });
  const withSet = (set: number, change: (draft: SetDraft) => SetDraft): SessionDraft =>
    withExercise((exercise) => ({ ...exercise, sets: exercise.sets.map((draft, index) => (index === set ? change(draft) : draft)) }));

  switch (action.type) {
    case 'setField': {
      if (!current.sets[action.set]) return state;
      const value = SANITIZERS[action.field](action.value);
      if (value === null) return state;
      return withSet(action.set, (draft) => ({ ...draft, [action.field]: value, edited: action.field === 'rir' ? draft.edited : true }));
    }
    case 'setDuration':
      return current.sets[action.set] ? withSet(action.set, (draft) => ({ ...draft, durationSeconds: action.seconds, edited: true })) : state;
    case 'toggleDone':
      return current.sets[action.set] ? withSet(action.set, (draft) => ({ ...draft, done: !draft.done })) : state;
    case 'addSet':
      return withExercise((exercise) => ({ ...exercise, sets: [...exercise.sets, newExtraSet(exercise.sets.at(-1), exercise.measure)] }));
    case 'removeExtraSet': {
      const last = current.sets.at(-1);
      // A set the coach commented on cannot go: the server refuses it.
      if (!last?.extra || last.coachComment) return state;
      return withExercise((exercise) => ({ ...exercise, sets: exercise.sets.slice(0, -1) }));
    }
    case 'setSetNote':
      return current.sets[action.set] ? withSet(action.set, (draft) => ({ ...draft, note: action.note })) : state;
    case 'setExerciseNote':
      return withExercise((exercise) => ({ ...exercise, note: action.note }));
  }
};

const numeric = (value: string) => (value === '' ? undefined : Number(value));

const toSetBody = (set: SetDraft): SaveSetBody => {
  // A suggestion nobody touched or ticked is not a record.
  const counts = set.edited || set.done;
  // A time set sends its duration and never reps or weight, and the other way round: the server refuses a mix.
  const timed = set.measure === 'time';
  const reps = counts && !timed ? numeric(set.reps) : undefined;
  const weightKg = counts && !timed ? numeric(set.weightKg) : undefined;
  const durationSeconds = counts && timed && set.durationSeconds !== null ? set.durationSeconds : undefined;
  const rir = numeric(set.rir);
  const note = set.note.trim();
  return {
    ...(set.id === undefined ? {} : { id: set.id }),
    done: set.done,
    ...(reps === undefined ? {} : { reps }),
    ...(weightKg === undefined ? {} : { weightKg }),
    ...(durationSeconds === undefined ? {} : { durationSeconds }),
    ...(rir === undefined ? {} : { rir }),
    ...(note === '' ? {} : { note }),
  };
};

const toSaveBody = (draft: SessionDraft): SaveWorkoutBody => ({
  version: draft.version,
  sessionDay: draft.sessionDay,
  exercises: draft.exercises.map((exercise) => {
    const note = exercise.note.trim();
    return {
      ...(exercise.id === undefined ? {} : { id: exercise.id }),
      exerciseId: exercise.exerciseId,
      ...(note === '' ? {} : { note }),
      sets: exercise.sets.map(toSetBody),
    };
  }),
});

/**
 * What the server answered to a save. It decides ids, version, set types and the comments of the coach; what she
 * is typing meanwhile stays as it is.
 */
const applySaved = (draft: SessionDraft, saved: WorkoutLogDto): SessionDraft => ({
  ...draft,
  version: saved.version,
  exercises: draft.exercises.map((exercise, index) => {
    const stored = saved.exercises[index];
    if (!stored) return exercise;
    return {
      ...exercise,
      id: stored.id,
      coachComment: stored.coachComment,
      sets: exercise.sets.map((set, position) => {
        const storedSet = stored.sets[position];
        return storedSet ? { ...set, id: storedSet.id, type: storedSet.type, extra: storedSet.extra, coachComment: storedSet.coachComment } : set;
      }),
    };
  }),
});

/** "Aprox.", "Drop", "Fallo" or the number among the normal sets. */
const setLabels = (exercise: ExerciseDraft): string[] => {
  let normal = 0;
  return exercise.sets.map((set) => {
    if (set.type === 'working') return String(++normal);
    return messages.workout.setLabels[set.type];
  });
};

/** True once a set is ticked: from then on the day is no longer a choice of session. */
const anyDone = (draft: SessionDraft): boolean => draft.exercises.some((exercise) => exercise.sets.some((set) => set.done));

/** "1 de aprox. + 2 × 10 · 45 kg · 90 s". */
const planLine = (exercise: ExerciseDraft): string => {
  const warmups = exercise.planSets.filter((set) => set.type === 'warmup');
  const working = exercise.planSets.filter((set) => set.type !== 'warmup');
  const first = working[0];
  // A time exercise says how long each set lasts ("3 × 45 s") and has no load.
  const timed = exercise.measure === 'time';
  const target = timed && first?.durationSeconds != null ? formatDuration(first.durationSeconds) : (first?.reps.trim() ?? '');
  const counts = [
    warmups.length > 0 ? text.warmups(warmups.length) : '',
    working.length > 0 ? text.working(working.length, target) : '',
  ].filter(Boolean);
  const load = !timed && first?.load.trim() ? text.load(first.load.trim()) : '';
  const rest = exercise.rest === null ? '' : text.rest(exercise.rest);
  return [counts.join(' + '), load, rest].filter(Boolean).join(' · ');
};

export { anyDone, applySaved, buildDraft, exerciseFinished, incompleteCount, planLine, sanitizeReps, sanitizeRir, sanitizeWeight, sessionComplete, sessionReducer, setComplete, setLabels, toSaveBody };
export type { ExerciseDraft, SaveWorkoutBody, SessionAction, SessionDraft, SetDraft };
