import type { ExerciseMeasure, RoutineExercise, RoutineSession, RoutineSet, SetType, WorkoutExercise, WorkoutLogDto, WorkoutSet, WorkoutVideoDto } from '@app/shared';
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
  /** Added for this one training: it is not in the routine. Only the owner adds them. */
  extra: boolean;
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

// What a log looks like to the session, whoever wrote it: the patient's (with the comments of her nutritionist) or the
// owner's (with extra exercises, and no comments).
type LoggedSet = Omit<WorkoutSet, 'coachComment'> & { coachComment?: string | undefined };
type LoggedExercise = Omit<WorkoutExercise, 'sets' | 'coachComment'> & { extra?: boolean; coachComment?: string | undefined; sets: LoggedSet[] };
type SessionLog = Pick<WorkoutLogDto, 'version' | 'sessionTitle' | 'startedAt' | 'finishedAt' | 'summary'> & {
  exercises: LoggedExercise[];
  /** The id of the log and its videos: only the patient's has them. */
  id?: string | undefined;
  videos?: WorkoutVideoDto[] | undefined;
};

type SaveSetBody = { id?: string; type?: SetType; reps?: number; weightKg?: number; durationSeconds?: number; rir?: number; done: boolean; note?: string };
type SaveExerciseBody = { id?: string; exerciseId: string; note?: string; sets: SaveSetBody[] };
type SaveWorkoutBody = { version: number; exercises: SaveExerciseBody[] };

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
  extra: false,
  name: planned.nameSnapshot,
  measure: planned.measure,
  rest: planned.rest,
  hint: planned.notes,
  planSets: planned.series,
  note: '',
  sets: planned.series.map((set) => planSet(set, planned.measure)),
});

const logSet = (saved: LoggedSet, planned: RoutineSet | undefined, measure: ExerciseMeasure): SetDraft => {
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

const exerciseFromLog = (saved: LoggedExercise, found: RoutineExercise | undefined): ExerciseDraft => {
  // An exercise added for the day has no plan at all.
  const planned = saved.extra ? undefined : found;
  // The sets that are not extra are the ones of the plan, in order.
  const planSets = planned?.series ?? [];
  let position = 0;
  return {
    id: saved.id,
    exerciseId: saved.exerciseId,
    extra: saved.extra ?? false,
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

type BuildInput = { sessionDay: string; session: RoutineSession | null; log: SessionLog | null };

/** The day as the screen shows it: what was saved, plus what the plan still asks for. */
const buildDraft = ({ sessionDay, session, log }: BuildInput): SessionDraft => {
  const planned = new Map((session?.exercises ?? []).map((exercise) => [exercise.exerciseId, exercise]));
  if (!log) {
    return { sessionDay, title: session?.title ?? '', version: 0, exercises: (session?.exercises ?? []).map(exerciseFromPlan) };
  }
  const logged = log.exercises.map((exercise) => exerciseFromLog(exercise, planned.get(exercise.exerciseId)));
  const loggedIds = new Set(log.exercises.filter((exercise) => !exercise.extra).map((exercise) => exercise.exerciseId));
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

type ExtraExercise = { exerciseId: string; name: string; measure: ExerciseMeasure };

type SessionAction =
  | { type: 'addExercise'; added: ExtraExercise }
  | { type: 'removeExercise'; exercise: number }
  | { type: 'setField'; exercise: number; set: number; field: keyof typeof SANITIZERS; value: string }
  | { type: 'setDuration'; exercise: number; set: number; seconds: number | null }
  | { type: 'toggleDone'; exercise: number; set: number }
  | { type: 'addSet'; exercise: number; setType?: SetType }
  | { type: 'removeExtraSet'; exercise: number }
  | { type: 'setSetNote'; exercise: number; set: number; note: string }
  | { type: 'setExerciseNote'; exercise: number; note: string };

const exerciseFinished = (exercise: ExerciseDraft): boolean => exercise.sets.length > 0 && exercise.sets.every((set) => set.done);

/** Ticked, with its numbers: the time for a time set (RER optional), or reps, weight and RER for the rest. */
const setComplete = (set: SetDraft): boolean =>
  set.done && (set.measure === 'time' ? set.durationSeconds !== null : set.reps !== '' && set.weightKg !== '' && set.rir !== '');

/** How many sets still lack the tick or one of the three numbers. */
const incompleteCount = (draft: SessionDraft): number =>
  draft.exercises.reduce((total, exercise) => total + exercise.sets.filter((set) => !setComplete(set)).length, 0);

type MissingPart = 'done' | 'reps' | 'weight' | 'time' | 'rir';
type MissingSet = { exercise: number; set: number; parts: MissingPart[] };

/** Which cells of which set still lack their ✓ or a number, in the order she sees them. */
const missingCells = (draft: SessionDraft): MissingSet[] =>
  draft.exercises.flatMap((exercise, exerciseIndex) =>
    exercise.sets.flatMap((set, setIndex): MissingSet[] => {
      const parts: MissingPart[] = [];
      if (set.measure === 'time') {
        if (set.durationSeconds === null) parts.push('time');
      } else {
        if (set.reps === '') parts.push('reps');
        if (set.weightKg === '') parts.push('weight');
        if (set.rir === '') parts.push('rir');
      }
      if (!set.done) parts.push('done');
      return parts.length === 0 ? [] : [{ exercise: exerciseIndex, set: setIndex, parts }];
    }),
  );

const sessionComplete = (draft: SessionDraft): boolean => draft.exercises.length > 0 && incompleteCount(draft) === 0;

const newExtraSet = (last: SetDraft | undefined, measure: ExerciseMeasure, type: SetType = 'working'): SetDraft => ({
  type,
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

/** Sets of a new exercise for the day, and the least of them: she asked for it, not the plan. */
const EXTRA_EXERCISE_SETS = 3;

const exerciseFromLibrary = ({ exerciseId, name, measure }: ExtraExercise): ExerciseDraft => ({
  exerciseId,
  extra: true,
  name,
  measure,
  rest: null,
  hint: '',
  planSets: [],
  note: '',
  sets: Array.from({ length: EXTRA_EXERCISE_SETS }, () => ({ ...newExtraSet(undefined, measure), extra: false })),
});

/** Only the last set can go, and only one she added: or, in an exercise of the day, any of them but the first. */
const canRemoveSet = (exercise: ExerciseDraft): boolean => {
  const last = exercise.sets.at(-1);
  if (!last || last.coachComment) return false;
  return last.extra || (exercise.extra && exercise.sets.length > 1);
};

/** An exercise added for the day goes as long as nothing in it was ticked and another one stays. */
const canRemoveExercise = (draft: SessionDraft, index: number): boolean => {
  const exercise = draft.exercises[index];
  return exercise !== undefined && exercise.extra && draft.exercises.length > 1 && !exercise.sets.some((set) => set.done);
};

// Returns the same state when the action changes nothing, so React does not paint again.
const sessionReducer = (state: SessionDraft, action: SessionAction): SessionDraft => {
  if (action.type === 'addExercise') return { ...state, exercises: [...state.exercises, exerciseFromLibrary(action.added)] };
  if (action.type === 'removeExercise') {
    return canRemoveExercise(state, action.exercise) ? { ...state, exercises: state.exercises.filter((_, index) => index !== action.exercise) } : state;
  }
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
      return withExercise((exercise) => ({
        ...exercise,
        sets: [...exercise.sets, newExtraSet(exercise.sets.at(-1), exercise.measure, action.setType)],
      }));
    case 'removeExtraSet': {
      // A set the coach commented on cannot go: the server refuses it.
      if (!canRemoveSet(current)) return state;
      return withExercise((exercise) => ({ ...exercise, sets: exercise.sets.slice(0, -1) }));
    }
    case 'setSetNote':
      return current.sets[action.set] ? withSet(action.set, (draft) => ({ ...draft, note: action.note })) : state;
    case 'setExerciseNote':
      return withExercise((exercise) => ({ ...exercise, note: action.note }));
  }
};

const numeric = (value: string) => (value === '' ? undefined : Number(value));

const toSetBody = (set: SetDraft, withType: boolean): SaveSetBody => {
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
    // Only the owner says what kind of set it is; for the patient the plan does.
    ...(withType ? { type: set.type } : {}),
    done: set.done,
    ...(reps === undefined ? {} : { reps }),
    ...(weightKg === undefined ? {} : { weightKg }),
    ...(durationSeconds === undefined ? {} : { durationSeconds }),
    ...(rir === undefined ? {} : { rir }),
    ...(note === '' ? {} : { note }),
  };
};

const toSaveBody = (draft: SessionDraft, withType = false): SaveWorkoutBody => ({
  version: draft.version,
  exercises: draft.exercises.map((exercise) => {
    const note = exercise.note.trim();
    return {
      ...(exercise.id === undefined ? {} : { id: exercise.id }),
      exerciseId: exercise.exerciseId,
      ...(note === '' ? {} : { note }),
      sets: exercise.sets.map((set) => toSetBody(set, withType)),
    };
  }),
});

type SavedLog = {
  version: number;
  exercises: { id: string; coachComment?: string | undefined; sets: { id: string; type: SetType; extra: boolean; coachComment?: string | undefined }[] }[];
};

/**
 * What the server answered to a save. It decides ids, version, set types and the comments of the coach; what she
 * is typing meanwhile stays as it is.
 */
const applySaved = (draft: SessionDraft, saved: SavedLog): SessionDraft => ({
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
  if (exercise.extra) return text.extra;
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

export { anyDone, applySaved, buildDraft, canRemoveExercise, canRemoveSet, exerciseFinished, incompleteCount, missingCells, planLine, sanitizeReps, sanitizeRir, sanitizeWeight, sessionComplete, sessionReducer, setComplete, setLabels, toSaveBody };
export type { ExerciseDraft, ExtraExercise, SaveWorkoutBody, SessionAction, SessionDraft, SessionLog, SetDraft };
