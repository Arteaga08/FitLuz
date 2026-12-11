'use client';

import type { Weekday } from '@app/shared';
import { EraserIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { TextField } from '@/components/ui/TextField';
import { MAX_EXERCISES_PER_SESSION, SESSION_TITLE_MAX } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';
import { routineReducer, type RoutineAction, type RoutineDraft } from '@/lib/plans/routineDraft';
import { WEEKDAYS } from '@/lib/plans/weekdays';
import { DayPicker, dayName } from './DayPicker';
import { ExerciseBlock } from './ExerciseBlock';
import { ExercisePicker } from './ExercisePicker';
import { WideButton } from './WideButton';

type RoutineEditorProps = {
  value: RoutineDraft;
  onChange: (value: RoutineDraft) => void;
  /** Exercises that are no longer offered, to say so where the plan still has them. */
  archivedIds: ReadonlySet<string>;
};

const text = messages.routineEditor;

const hasContent = (value: RoutineDraft, day: Weekday) => {
  const session = value[day];
  return Boolean(session && (session.title.trim() || session.exercises.length));
};

const RoutineEditor = ({ value, onChange, archivedIds }: RoutineEditorProps) => {
  const [day, setDay] = useState<Weekday>(() => WEEKDAYS.find((item) => hasContent(value, item)) ?? 'mon');
  const [picking, setPicking] = useState(false);
  const dispatch = (action: RoutineAction) => onChange(routineReducer(value, action));
  const exercises = value[day]?.exercises ?? [];
  const full = exercises.length >= MAX_EXERCISES_PER_SESSION;

  return (
    <div className="flex flex-col gap-4">
      <DayPicker value={day} filled={WEEKDAYS.filter((item) => hasContent(value, item))} onChange={setDay} />
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h3 className="text-base font-semibold">{dayName(day)}</h3>
        {value[day] && (
          <Button variant="ghost" onClick={() => dispatch({ day, type: 'clearDay' })}>
            <EraserIcon weight="bold" size={18} aria-hidden="true" />
            {text.clearDay}
          </Button>
        )}
      </div>
      <TextField
        label={text.dayTitle}
        placeholder={text.dayTitlePlaceholder}
        maxLength={SESSION_TITLE_MAX}
        autoComplete="off"
        value={value[day]?.title ?? ''}
        onChange={(event) => dispatch({ day, type: 'setDayTitle', title: event.target.value })}
      />
      {exercises.length ? (
        <ul className="divide-y divide-border">
          {exercises.map((exercise, index) => (
            <ExerciseBlock
              // The day is part of the key, so an open list does not follow to another day.
              key={`${day}-${index}`}
              day={day}
              index={index}
              exercise={exercise}
              archived={archivedIds.has(exercise.exerciseId)}
              dispatch={dispatch}
            />
          ))}
        </ul>
      ) : (
        <p className="py-3 text-center text-[0.8125rem] text-muted">{text.noExercises}</p>
      )}
      <WideButton outlined disabled={full} onClick={() => setPicking(true)}>
        {text.addExercise}
      </WideButton>
      {full && <p className="text-center text-[0.8125rem] text-muted">{text.maxExercises(MAX_EXERCISES_PER_SESSION)}</p>}
      <Dialog open={picking} onClose={() => setPicking(false)} title={text.picker.title}>
        <ExercisePicker
          onPick={(exercise) => {
            dispatch({ day, type: 'addExercise', exercise: { exerciseId: exercise.id, name: exercise.name } });
            setPicking(false);
          }}
        />
      </Dialog>
    </div>
  );
};

export { RoutineEditor };
