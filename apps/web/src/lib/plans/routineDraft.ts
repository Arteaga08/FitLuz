import type { ExerciseMeasure, RoutineSet, Weekday } from '@app/shared';
import { MAX_EXERCISES_PER_SESSION, REST_SECONDS_MAX, SETS_MAX } from '@/lib/library/limits';

type ExerciseDraft = {
  exerciseId: string;
  /** Only to show it: the server copies the names again on every save. */
  name: string;
  /** Decides the columns of its sets: reps and weight, or time. */
  measure: ExerciseMeasure;
  series: RoutineSet[];
  /** As typed; empty means no rest set. */
  rest: string;
  notes: string;
};
type SessionDraft = { title: string; exercises: ExerciseDraft[] };
/** A day only exists once something is written in it. */
type RoutineDraft = Partial<Record<Weekday, SessionDraft>>;

type RoutineAction = { day: Weekday } & (
  | { type: 'setDayTitle'; title: string }
  | { type: 'clearDay' }
  | { type: 'addExercise'; exercise: { exerciseId: string; name: string; measure: ExerciseMeasure } }
  | { type: 'removeExercise'; exercise: number }
  | { type: 'addSet'; exercise: number }
  | { type: 'removeSet'; exercise: number; set: number }
  | { type: 'setSet'; exercise: number; set: number; changes: Partial<RoutineSet> }
  | { type: 'setRest'; exercise: number; rest: string }
  | { type: 'setNotes'; exercise: number; notes: string }
);

const emptySet = (): RoutineSet => ({ type: 'working', reps: '', load: '', durationSeconds: null });

const isRest = (value: string) => value === '' || (/^\d{1,3}$/.test(value) && Number(value) <= REST_SECONDS_MAX);

// Returns the same state when the action is not allowed.
const routineReducer = (state: RoutineDraft, action: RoutineAction): RoutineDraft => {
  const session = state[action.day] ?? { title: '', exercises: [] };
  const withSession = (changes: Partial<SessionDraft>): RoutineDraft => ({ ...state, [action.day]: { ...session, ...changes } });
  const withExercise = (index: number, change: (exercise: ExerciseDraft) => ExerciseDraft): RoutineDraft => {
    const current = session.exercises[index];
    if (!current) return state;
    const next = change(current);
    return next === current ? state : withSession({ exercises: session.exercises.map((item, i) => (i === index ? next : item)) });
  };

  switch (action.type) {
    case 'setDayTitle':
      return withSession({ title: action.title });
    case 'clearDay': {
      const rest = { ...state };
      delete rest[action.day];
      return rest;
    }
    case 'addExercise':
      if (session.exercises.length >= MAX_EXERCISES_PER_SESSION) return state;
      return withSession({ exercises: [...session.exercises, { ...action.exercise, series: [emptySet()], rest: '', notes: '' }] });
    case 'removeExercise':
      return withSession({ exercises: session.exercises.filter((_, i) => i !== action.exercise) });
    case 'addSet':
      return withExercise(action.exercise, (item) =>
        item.series.length >= SETS_MAX ? item : { ...item, series: [...item.series, { ...(item.series.at(-1) ?? emptySet()) }] },
      );
    case 'removeSet':
      return withExercise(action.exercise, (item) =>
        item.series.length <= 1 ? item : { ...item, series: item.series.filter((_, i) => i !== action.set) },
      );
    case 'setSet':
      return withExercise(action.exercise, (item) => ({
        ...item,
        series: item.series.map((set, i) => (i === action.set ? { ...set, ...action.changes } : set)),
      }));
    case 'setRest':
      return withExercise(action.exercise, (item) => (isRest(action.rest) ? { ...item, rest: action.rest } : item));
    case 'setNotes':
      return withExercise(action.exercise, (item) => ({ ...item, notes: action.notes }));
  }
};

export { routineReducer };
export type { ExerciseDraft, RoutineAction, RoutineDraft, SessionDraft };
