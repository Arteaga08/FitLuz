'use client';

import type { Weekday } from '@app/shared';
import { TrashIcon } from '@/components/icons/glyphs/TrashIcon';
import { Chip } from '@/components/ui/Chip';
import { TextField } from '@/components/ui/TextField';
import { EXERCISE_NOTES_MAX, SETS_MAX } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';
import type { ExerciseDraft, RoutineAction } from '@/lib/plans/routineDraft';
import { SetRows } from './SetRows';
import { WideButton } from './WideButton';

type ExerciseBlockProps = {
  day: Weekday;
  index: number;
  exercise: ExerciseDraft;
  archived: boolean;
  dispatch: (action: RoutineAction) => void;
};

const text = messages.routineEditor;

const ExerciseBlock = ({ day, index, exercise, archived, dispatch }: ExerciseBlockProps) => {
  const at = { day, exercise: index };

  return (
    <li className="flex flex-col gap-2.5 py-4">
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <h4 className="font-semibold break-words">{exercise.name}</h4>
          {archived && <Chip>{text.archived}</Chip>}
        </div>
        <button
          type="button"
          aria-label={text.removeExercise(exercise.name)}
          onClick={() => dispatch({ ...at, type: 'removeExercise' })}
          className="grid size-11 shrink-0 place-items-center rounded-control hover:bg-raised"
        >
          <TrashIcon weight="bold" size={18} aria-hidden="true" />
        </button>
      </div>
      <SetRows
        series={exercise.series}
        measure={exercise.measure}
        onChange={(set, changes) => dispatch({ ...at, type: 'setSet', set, changes })}
        onRemove={(set) => dispatch({ ...at, type: 'removeSet', set })}
      />
      <WideButton disabled={exercise.series.length >= SETS_MAX} onClick={() => dispatch({ ...at, type: 'addSet' })}>
        {text.addSet}
      </WideButton>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label={text.rest}
          inputMode="numeric"
          placeholder={text.optional}
          autoComplete="off"
          value={exercise.rest}
          onChange={(event) => dispatch({ ...at, type: 'setRest', rest: event.target.value })}
        />
        <TextField
          label={text.notes}
          maxLength={EXERCISE_NOTES_MAX}
          placeholder={text.optional}
          autoComplete="off"
          value={exercise.notes}
          onChange={(event) => dispatch({ ...at, type: 'setNotes', notes: event.target.value })}
        />
      </div>
    </li>
  );
};

export { ExerciseBlock };
