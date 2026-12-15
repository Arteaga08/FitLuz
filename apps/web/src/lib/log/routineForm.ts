import type { ExerciseMeasure, OwnerRoutineDto, RoutineExercise, Weekday } from '@app/shared';
import type { RoutineBody } from '@/lib/api/me';
import { messages } from '@/lib/messages/es-MX';
import { routineReducer, type ExerciseDraft, type RoutineAction } from '@/lib/plans/routineDraft';
import { WEEKDAYS } from '@/lib/plans/weekdays';

const text = messages.routineForm;

type RoutineFormDraft = { name: string; weekdays: Weekday[]; exercises: ExerciseDraft[] };

// A routine of hers is one session, not a week: the editor of a plan works per day, so the one session lives in one
// day of it that nobody sees.
const SLOT: Weekday = 'mon';

type ExerciseAction = RoutineAction extends infer Action
  ? Action extends { type: 'addExercise' | 'removeExercise' | 'addSet' | 'removeSet' | 'setSet' | 'setRest' | 'setNotes' }
    ? Omit<Action, 'day'>
    : never
  : never;

type RoutineFormAction = { type: 'setName'; name: string } | { type: 'toggleWeekday'; day: Weekday } | ExerciseAction;

// The blocks of the plan editor talk in the actions of a day; the two that are about the day itself do not exist here.
const fromBlockAction = (action: RoutineAction): ExerciseAction | null => {
  if (action.type === 'setDayTitle' || action.type === 'clearDay') return null;
  const { day, ...rest } = action;
  void day;
  return rest as ExerciseAction;
};

const emptyRoutine = (): RoutineFormDraft => ({ name: '', weekdays: [], exercises: [] });

const fromExercise = (exercise: RoutineExercise): ExerciseDraft => ({
  exerciseId: exercise.exerciseId,
  name: exercise.nameSnapshot,
  measure: exercise.measure satisfies ExerciseMeasure,
  series: exercise.series.map((set) => ({ ...set })),
  rest: exercise.rest === null ? '' : String(exercise.rest),
  notes: exercise.notes,
});

const toRoutineForm = (routine: OwnerRoutineDto): RoutineFormDraft => ({
  name: routine.name,
  weekdays: [...routine.weekdays],
  exercises: routine.exercises.map(fromExercise),
});

const routineFormReducer = (state: RoutineFormDraft, action: RoutineFormAction): RoutineFormDraft => {
  if (action.type === 'setName') return { ...state, name: action.name };
  if (action.type === 'toggleWeekday') {
    const { day } = action;
    const picked = state.weekdays.includes(day) ? state.weekdays.filter((item) => item !== day) : [...state.weekdays, day];
    return { ...state, weekdays: WEEKDAYS.filter((item) => picked.includes(item)) };
  }
  const next = routineReducer({ [SLOT]: { title: '', exercises: state.exercises } }, { ...action, day: SLOT } as RoutineAction);
  const exercises = next[SLOT]?.exercises ?? [];
  return exercises === state.exercises ? state : { ...state, exercises };
};

/** What is wrong before sending it, in her words; null when it can go. */
const validateRoutine = (draft: RoutineFormDraft): string | null => {
  if (draft.name.trim() === '') return text.needName;
  if (draft.exercises.length === 0) return text.needExercise;
  return null;
};

const toRoutineBody = (draft: RoutineFormDraft): RoutineBody => ({
  name: draft.name.trim(),
  weekdays: draft.weekdays,
  exercises: draft.exercises.map(({ exerciseId, series, rest, notes }) => ({
    exerciseId,
    series,
    rest: rest === '' ? null : Number(rest),
    notes,
  })),
});

export { emptyRoutine, fromBlockAction, routineFormReducer, toRoutineBody, toRoutineForm, validateRoutine };
export type { RoutineFormAction, RoutineFormDraft };
