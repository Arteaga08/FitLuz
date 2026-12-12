'use client';

import type { ExerciseProgress } from '@app/shared';
import { BarbellIcon, NotePencilIcon, PlusIcon, QuestionIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { Chip } from '@/components/ui/Chip';
import { messages } from '@/lib/messages/es-MX';
import { exerciseOutcome } from '@/lib/workout/outcome';
import { exerciseFinished, planLine, setLabels, type ExerciseDraft } from '@/lib/workout/sessionDraft';
import { SetRow, type SetField } from './SetRow';

const text = messages.workout;
const TONES = { progressed: 'ok', same: 'neutral', regressed: 'warn', first: 'neutral' } as const;

type ExerciseCardProps = {
  exercise: ExerciseDraft;
  progress: ExerciseProgress | undefined;
  onField: (set: number, field: SetField, value: string) => void;
  onToggleDone: (set: number) => void;
  onSetNote: (set: number, note: string) => void;
  onExerciseNote: (note: string) => void;
  onAddSet: () => void;
  onRemoveSet: () => void;
  onCommit: () => void;
  onDetail: () => void;
};

const ExerciseCard = ({ exercise, progress, onField, onToggleDone, onSetNote, onExerciseNote, onAddSet, onRemoveSet, onCommit, onDetail }: ExerciseCardProps) => {
  const [rirHelp, setRirHelp] = useState(false);
  const [openNotes, setOpenNotes] = useState<ReadonlySet<number>>(new Set());
  const [exerciseNoteOpen, setExerciseNoteOpen] = useState(false);
  const labels = setLabels(exercise);
  const last = exercise.sets.at(-1);
  const finished = exerciseFinished(exercise);
  const outcome = exerciseOutcome(progress?.result ?? null);
  const line = planLine(exercise);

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
      </div>
      {exercise.hint && <p className="mt-2 text-[0.9375rem] text-muted">{exercise.hint}</p>}
      {rirHelp && <p className="mt-2 text-[0.8125rem]">{text.rirHelp}</p>}

      <div className="mt-2 grid grid-cols-[48px_repeat(3,minmax(0,1fr))_48px] items-center justify-items-center gap-x-1.5 gap-y-2">
        <span className="text-[0.8125rem] text-muted">{text.columns.set}</span>
        <span className="text-[0.8125rem] text-muted">{text.columns.reps}</span>
        <span className="text-[0.8125rem] text-muted">{text.columns.weight}</span>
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
          <SetRow
            key={index}
            set={set}
            label={labels[index] ?? ''}
            name={text.setName(String(index + 1))}
            noteOpen={openNotes.has(index)}
            onField={(field, value) => onField(index, field, value)}
            onToggleDone={() => onToggleDone(index)}
            onToggleNote={() => toggleNote(index)}
            onNote={(note) => onSetNote(index, note)}
            onCommit={onCommit}
          />
        ))}
      </div>

      <div className="mt-2.5 grid grid-cols-[48px_minmax(0,1fr)_48px] gap-x-1.5">
        <button
          type="button"
          onClick={onAddSet}
          className="col-start-2 inline-flex h-11 items-center justify-center gap-2 rounded-control bg-brand-soft text-sm font-semibold text-brand-strong"
        >
          <PlusIcon weight="bold" size={18} aria-hidden="true" />
          {text.addSet}
        </button>
      </div>
      {last?.extra && !last.coachComment && (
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
