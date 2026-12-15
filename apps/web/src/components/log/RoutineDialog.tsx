'use client';

import type { OwnerRoutineDto, Weekday } from '@app/shared';
import { useReducer, useState } from 'react';
import { ExerciseBlock } from '@/components/plans/ExerciseBlock';
import { ExercisePicker } from '@/components/plans/ExercisePicker';
import { WideButton } from '@/components/plans/WideButton';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog } from '@/components/ui/Dialog';
import { InlineError } from '@/components/ui/InlineError';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/ToastProvider';
import { meApi } from '@/lib/api/me';
import { toErrorMessage } from '@/lib/api/client';
import { MAX_EXERCISES_PER_SESSION } from '@/lib/library/limits';
import { emptyRoutine, fromBlockAction, routineFormReducer, toRoutineBody, toRoutineForm, validateRoutine } from '@/lib/log/routineForm';
import { messages } from '@/lib/messages/es-MX';
import { WEEKDAYS } from '@/lib/plans/weekdays';

const text = messages.ownerLog.form;
const editor = messages.routineEditor;
const dayNames = messages.ui.weekdayNames;
const NAME_MAX = 60;

type RoutineFormProps = {
  routine: OwnerRoutineDto | null;
  onClose: () => void;
  onSaved: (routine: OwnerRoutineDto) => void;
  onRemoved: (routineId: string) => void;
};

const RoutineForm = ({ routine, onClose, onSaved, onRemoved }: RoutineFormProps) => {
  const notify = useToast();
  const [draft, dispatch] = useReducer(routineFormReducer, routine, (initial) => (initial ? toRoutineForm(initial) : emptyRoutine()));
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState('');
  const [removeBusy, setRemoveBusy] = useState(false);
  const full = draft.exercises.length >= MAX_EXERCISES_PER_SESSION;

  const save = async () => {
    const problem = validateRoutine(draft);
    if (problem) return setError(problem);
    setError('');
    setSaving(true);
    try {
      const body = toRoutineBody(draft);
      const saved = routine ? await meApi.updateRoutine(routine.id, body) : await meApi.createRoutine(body);
      notify(text.saved);
      onSaved(saved);
    } catch (failure) {
      setError(toErrorMessage(failure) || text.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!routine) return;
    setRemoveError('');
    setRemoveBusy(true);
    try {
      await meApi.removeRoutine(routine.id);
      notify(text.removed);
      onRemoved(routine.id);
    } catch {
      setRemoveError(text.removeFailed);
    } finally {
      setRemoveBusy(false);
    }
  };

  const toggleDay = (day: Weekday) => dispatch({ type: 'toggleWeekday', day });

  return (
    <div className="flex flex-col gap-4">
      <TextField
        label={text.name}
        placeholder={text.namePlaceholder}
        maxLength={NAME_MAX}
        autoComplete="off"
        value={draft.name}
        onChange={(event) => dispatch({ type: 'setName', name: event.target.value })}
      />
      <fieldset>
        <legend className="mb-1.5 text-[0.8125rem] font-semibold">{text.days}</legend>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((day, index) => (
            <button
              key={day}
              type="button"
              aria-label={dayNames[index]}
              aria-pressed={draft.weekdays.includes(day)}
              onClick={() => toggleDay(day)}
              className="h-11 rounded-control border-[1.5px] border-border text-[0.8125rem] font-semibold aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-on-brand"
            >
              {dayNames[index]?.slice(0, 3)}
            </button>
          ))}
        </div>
      </fieldset>
      {draft.exercises.length ? (
        <ul className="divide-y divide-border">
          {draft.exercises.map((exercise, index) => (
            // One session, kept under one day of the shared blocks that nobody sees.
            <ExerciseBlock key={index} day="mon" index={index} exercise={exercise} archived={false} dispatch={(action) => {
                const mapped = fromBlockAction(action);
                if (mapped) dispatch(mapped);
              }}
            />
          ))}
        </ul>
      ) : (
        <p className="py-3 text-center text-[0.8125rem] text-muted">{text.noExercises}</p>
      )}
      <WideButton outlined disabled={full} onClick={() => setPicking(true)}>
        {editor.addExercise}
      </WideButton>
      {full && <p className="text-center text-[0.8125rem] text-muted">{editor.maxExercises(MAX_EXERCISES_PER_SESSION)}</p>}
      {error && <InlineError>{error}</InlineError>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {routine ? (
          <Button variant="danger" disabled={saving} onClick={() => setRemoving(true)}>
            {text.remove}
          </Button>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={saving} onClick={onClose}>
            {messages.common.cancel}
          </Button>
          <Button loading={saving} loadingText={text.saving} onClick={() => void save()}>
            {text.save}
          </Button>
        </div>
      </div>
      <Dialog open={picking} onClose={() => setPicking(false)} title={editor.picker.title} tall>
        <ExercisePicker
          onPick={(exercise) => {
            dispatch({ type: 'addExercise', exercise: { exerciseId: exercise.id, name: exercise.name, measure: exercise.measure } });
            setPicking(false);
          }}
        />
      </Dialog>
      <ConfirmDialog
        open={removing}
        title={text.removeTitle}
        text={text.removeText}
        confirm={text.remove}
        busyText={text.removing}
        busy={removeBusy}
        error={removeError}
        variant="danger"
        onConfirm={() => void remove()}
        onClose={() => setRemoving(false)}
      />
    </div>
  );
};

type RoutineDialogProps = Omit<RoutineFormProps, 'routine'> & {
  open: boolean;
  /** Null is a new routine. */
  routine: OwnerRoutineDto | null;
};

// The form lives only while the dialog is open: each time it opens it starts from the routine, not from the last try.
const RoutineDialog = ({ open, routine, ...handlers }: RoutineDialogProps) => (
  <Dialog open={open} onClose={handlers.onClose} title={routine ? text.editTitle : text.newTitle} tall keepOnBackdrop>
    {open && <RoutineForm routine={routine} {...handlers} />}
  </Dialog>
);

export { RoutineDialog };
