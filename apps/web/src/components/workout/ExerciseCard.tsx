'use client';

import type { ExerciseProgress, SetType } from '@app/shared';
import { ArrowsLeftRightIcon } from '@/components/icons/glyphs/ArrowsLeftRightIcon';
import { BarbellIcon } from '@/components/icons/glyphs/BarbellIcon';
import { MinusIcon } from '@/components/icons/glyphs/MinusIcon';
import { NotePencilIcon } from '@/components/icons/glyphs/NotePencilIcon';
import { PlayIcon } from '@/components/icons/glyphs/PlayIcon';
import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { QuestionIcon } from '@/components/icons/glyphs/QuestionIcon';
import { TrashIcon } from '@/components/icons/glyphs/TrashIcon';
import { Fragment, useState, type ReactNode } from 'react';
import { Chip } from '@/components/ui/Chip';
import { messages } from '@/lib/messages/es-MX';
import { exerciseOutcome } from '@/lib/workout/outcome';
import { formatClock } from '@/lib/workout/restTimer';
import { canRemoveSet, exerciseFinished, planLine, setLabels, type ExerciseDraft } from '@/lib/workout/sessionDraft';
import { SetRow, type SetField } from './SetRow';
import type { Stopwatch } from './useStopwatch';
import type { WeightUnit } from '@/lib/workout/weightUnit';

const text = messages.workout;
const setTypeNames = messages.routineEditor.setTypes;
const SET_TYPE_CHOICES: readonly SetType[] = ['working', 'warmup', 'drop', 'failure'];
const TONES = { progressed: 'ok', same: 'neutral', regressed: 'warn', first: 'neutral' } as const;

type ExerciseCardProps = {
  exercise: ExerciseDraft;
  progress: ExerciseProgress | undefined;
  /** Position of the exercise in the day, to tell which set the stopwatch belongs to. */
  index: number;
  stopwatch: Stopwatch;
  unit: WeightUnit;
  onToggleUnit: () => void;
  onField: (set: number, field: SetField, value: string) => void;
  onDuration: (set: number, seconds: number | null) => void;
  onToggleDone: (set: number) => void;
  onSetNote: (set: number, note: string) => void;
  onExerciseNote: (note: string) => void;
  /** Only the owner says the kind of set; for the patient it comes without one. */
  onAddSet: (type?: SetType) => void;
  setTypes: boolean;
  /** Only given for an exercise of the day with nothing ticked in it. */
  onRemoveExercise?: (() => void) | undefined;
  onRemoveSet: () => void;
  onCommit: () => void;
  onDetail: () => void;
  /** The video of this exercise; only the patient has one. */
  video?: ReactNode;
};

const ExerciseCard = ({ exercise, progress, index: position, stopwatch, unit, onToggleUnit, onField, onDuration, onToggleDone, onSetNote, onExerciseNote, onAddSet, onRemoveSet, setTypes, onRemoveExercise, onCommit, onDetail, video }: ExerciseCardProps) => {
  const [rirHelp, setRirHelp] = useState(false);
  const [choosingType, setChoosingType] = useState(false);
  const [openNotes, setOpenNotes] = useState<ReadonlySet<number>>(new Set());
  const [exerciseNoteOpen, setExerciseNoteOpen] = useState(false);
  const labels = setLabels(exercise);
  const last = exercise.sets.at(-1);
  const finished = exerciseFinished(exercise);
  const outcome = exerciseOutcome(progress?.result ?? null);
  const line = planLine(exercise);
  const timed = exercise.measure === 'time';
  const running = stopwatch.active?.exercise === position ? stopwatch.active.set : null;

  const toggleNote = (set: number) =>
    setOpenNotes((current) => {
      const next = new Set(current);
      if (!next.delete(set)) next.add(set);
      return next;
    });

  return (
    <section aria-label={exercise.name} className="rounded-panel bg-surface p-[18px]">
      <div className="flex items-center gap-3.5">
        <span className="grid size-16 shrink-0 place-items-center rounded-control bg-raised">
          <BarbellIcon weight="bold" size={32} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl leading-[1.15] font-semibold tracking-[-0.025em] sm:text-3xl">{exercise.name}</h2>
          {line && <p className="mt-1 text-lg font-semibold">{line}</p>}
        </div>
        {onRemoveExercise && (
          <button
            type="button"
            aria-label={text.removeExerciseAria(exercise.name)}
            onClick={onRemoveExercise}
            className="grid size-11 shrink-0 place-items-center rounded-control hover:bg-raised"
          >
            <TrashIcon weight="bold" size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {exercise.hint && <p className="mt-2 text-[0.9375rem] text-muted">{exercise.hint}</p>}
      {rirHelp && <p className="mt-2 text-[0.8125rem]">{text.rirHelp}</p>}

      <div className="mt-2 grid grid-cols-[48px_repeat(3,minmax(0,1fr))_48px] items-center justify-items-center gap-x-1.5 gap-y-2">
        <span className="text-[0.8125rem] text-muted">{text.columns.set}</span>
        {timed ? (
          <span className="col-span-2 text-[0.8125rem] text-muted">{text.columns.time}</span>
        ) : (
          <>
            <span className="text-[0.8125rem] text-muted">{text.columns.reps}</span>
            <button
              type="button"
              aria-label={text.unitAria(unit)}
              onClick={onToggleUnit}
              className="inline-flex min-h-11 w-full items-center justify-center gap-0.5 rounded-control text-[0.8125rem] font-semibold text-brand-strong hover:bg-raised"
            >
              {unit}
              <ArrowsLeftRightIcon weight="bold" size={12} aria-hidden="true" />
            </button>
          </>
        )}
        <button
          type="button"
          aria-expanded={rirHelp}
          onClick={() => setRirHelp(!rirHelp)}
          className="inline-flex min-h-11 w-full items-center justify-center gap-0.5 text-[0.8125rem] text-muted"
        >
          {text.columns.rir}
          <QuestionIcon weight="bold" size={14} aria-hidden="true" />
        </button>
        <span />
        {exercise.sets.map((set, index) => (
          <Fragment key={index}>
            <SetRow
              set={set}
              liveSeconds={running === index ? stopwatch.seconds : null}
              onDuration={(seconds) => onDuration(index, seconds)}
              label={labels[index] ?? ''}
              name={text.setName(String(index + 1))}
              unit={unit}
              noteOpen={openNotes.has(index)}
              onField={(field, value) => onField(index, field, value)}
              onToggleDone={() => onToggleDone(index)}
              onToggleNote={() => toggleNote(index)}
              onNote={(note) => onSetNote(index, note)}
              onCommit={onCommit}
            />
            {timed && !set.done && (
              <div className="col-span-5 w-full">
                {running === index ? (
                  <div className="flex items-center gap-2 rounded-full border border-brand bg-chrome px-2 py-1.5">
                    <button type="button" aria-label={text.stopwatch.lessAria} onClick={() => stopwatch.adjust(-1)} className="grid h-11 w-12 place-items-center rounded-control hover:bg-raised">
                      <MinusIcon weight="bold" size={16} aria-hidden="true" />
                      <span className="sr-only">−15 s</span>
                    </button>
                    <div className="flex flex-1 flex-col items-center leading-tight">
                      <span className="text-[0.8125rem] text-muted">{text.stopwatch.running}</span>
                      <output aria-label={text.stopwatch.aria} className="font-display text-[1.75rem] font-bold tabular-nums text-brand-strong">
                        {formatClock(stopwatch.seconds)}
                      </output>
                    </div>
                    <button type="button" aria-label={text.stopwatch.moreAria} onClick={() => stopwatch.adjust(1)} className="grid h-11 w-12 place-items-center rounded-control hover:bg-raised">
                      <PlusIcon weight="bold" size={16} aria-hidden="true" />
                      <span className="sr-only">+15 s</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => stopwatch.start(position, index)}
                    className="mx-auto inline-flex h-11 items-center gap-2 rounded-control bg-brand-soft px-4 text-sm font-semibold text-brand-strong"
                  >
                    <PlayIcon weight="bold" size={18} aria-hidden="true" />
                    {text.stopwatch.start}
                  </button>
                )}
              </div>
            )}
          </Fragment>
        ))}
      </div>

      <div className="mt-2.5 grid grid-cols-[48px_minmax(0,1fr)_48px] gap-x-1.5">
        <button
          type="button"
          aria-expanded={setTypes ? choosingType : undefined}
          onClick={() => (setTypes ? setChoosingType(!choosingType) : onAddSet())}
          className="col-start-2 inline-flex h-11 items-center justify-center gap-2 rounded-control bg-brand-soft text-sm font-semibold text-brand-strong"
        >
          <PlusIcon weight="bold" size={18} aria-hidden="true" />
          {text.addSet}
        </button>
      </div>
      {setTypes && choosingType && (
        <div role="group" aria-label={text.setTypeChoice} className="mt-1.5 grid grid-cols-2 gap-1.5 min-[420px]:grid-cols-4">
          {SET_TYPE_CHOICES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                onAddSet(type);
                setChoosingType(false);
              }}
              className="h-11 rounded-control border-[1.5px] border-border text-[0.8125rem] font-semibold hover:bg-raised"
            >
              {setTypeNames[type]}
            </button>
          ))}
        </div>
      )}
      {last && canRemoveSet(exercise) && (
        <button type="button" onClick={onRemoveSet} className="mx-auto mt-1 flex h-11 items-center rounded-control px-4 text-sm font-semibold text-muted hover:bg-raised hover:text-ink">
          {text.removeSet}
        </button>
      )}

      {finished && progress && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2" aria-live="polite">
          <Chip tone={TONES[outcome.kind]}>{outcome.chip}</Chip>
          <button type="button" onClick={onDetail} className="h-11 rounded-control px-3 text-sm font-semibold hover:bg-raised">
            {text.setDone.detail}
          </button>
        </div>
      )}

      {video && <div className="mt-3">{video}</div>}

      {exercise.coachComment && (
        <div className="mt-2.5 rounded-control bg-brand-soft px-3.5 py-2.5">
          <p className="text-[0.8125rem] font-semibold">{text.coachComment}</p>
          <p>{exercise.coachComment}</p>
        </div>
      )}

      {exerciseNoteOpen || exercise.note ? (
        <input
          type="text"
          value={exercise.note}
          maxLength={500}
          placeholder={text.noteField}
          aria-label={text.exerciseNote}
          onChange={(event) => onExerciseNote(event.target.value)}
          onBlur={onCommit}
          className="mt-2 h-11 w-full rounded-field border-[1.5px] border-field-border bg-surface px-3 text-base"
        />
      ) : (
        <button
          type="button"
          onClick={() => setExerciseNoteOpen(true)}
          className="mt-2 inline-flex h-11 items-center gap-2 rounded-control px-3 text-sm font-semibold hover:bg-raised"
        >
          <NotePencilIcon weight="bold" size={18} aria-hidden="true" />
          {text.exerciseNote}
        </button>
      )}
    </section>
  );
};

export { ExerciseCard };
