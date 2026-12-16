import { CheckIcon } from '@/components/icons/glyphs/CheckIcon';
import { NotePencilIcon } from '@/components/icons/glyphs/NotePencilIcon';
import { useState } from 'react';
import { DurationCell } from '@/components/plans/DurationCell';
import { messages } from '@/lib/messages/es-MX';
import type { SetDraft } from '@/lib/workout/sessionDraft';
import { isTypedWeight, toDisplay, toKilos, type WeightUnit } from '@/lib/workout/weightUnit';

const text = messages.workout;

type SetField = 'reps' | 'weightKg' | 'rir';
type SetRowProps = {
  set: SetDraft;
  /** "Aprox.", "Drop", "Fallo" or the number. */
  label: string;
  name: string;
  unit: WeightUnit;
  noteOpen: boolean;
  onField: (field: SetField, value: string) => void;
  /** The time of a time set, in whole seconds. */
  onDuration: (seconds: number | null) => void;
  /** What the stopwatch of this set reads while it runs; null when it is not running. */
  liveSeconds: number | null;
  onToggleDone: () => void;
  onToggleNote: () => void;
  onNote: (note: string) => void;
  onCommit: () => void;
};

const input =
  'h-[52px] w-full min-w-0 rounded-field border-[1.5px] border-field-border bg-surface px-1 text-center text-xl tabular-nums hover:enabled:border-muted placeholder:text-muted placeholder:font-normal';

// Five cells of the grid of the exercise. Reps and weight come with the suggestion of the plan: dashed and muted until
// she types or ticks them, so nobody takes a suggestion for something she did.
const SetRow = ({ set, label, name, unit, noteOpen, onField, onDuration, liveSeconds, onToggleDone, onToggleNote, onNote, onCommit }: SetRowProps) => {
  // Pounds are only how it is read and typed: while she types, her text stays as she wrote it; the draft keeps kilos.
  const [typing, setTyping] = useState<string | null>(null);
  const suggested = !set.edited && !set.done;
  const value = suggested ? 'border-dashed font-normal text-muted' : 'font-bold';
  const numeric = (field: SetField, mode: 'numeric' | 'decimal', aria: string, current: string, hint?: string) => (
    <input
      inputMode={mode}
      value={current}
      placeholder={hint ?? ''}
      aria-label={aria}
      onChange={(event) => onField(field, event.target.value)}
      onBlur={onCommit}
      onFocus={(event) => event.target.select()}
      className={`${input} ${field === 'rir' ? 'font-bold' : value}`}
    />
  );

  const weight = (
    <input
      inputMode="decimal"
      value={typing ?? toDisplay(set.weightKg, unit)}
      placeholder={set.hintLoad}
      aria-label={text.weightAria(name, unit)}
      onChange={(event) => {
        const value = event.target.value;
        if (!isTypedWeight(value, unit)) return;
        if (unit === 'kg') {
          onField('weightKg', value);
          return;
        }
        const kilos = toKilos(value, unit);
        if (kilos === null) return;
        setTyping(value);
        onField('weightKg', kilos);
      }}
      onBlur={() => {
        setTyping(null);
        onCommit();
      }}
      onFocus={(event) => event.target.select()}
      className={`${input} ${value}`}
    />
  );

  return (
    <>
      <button
        type="button"
        aria-label={text.noteAria(name)}
        aria-expanded={noteOpen}
        onClick={onToggleNote}
        className={`flex min-h-[52px] w-12 flex-col items-center justify-center rounded-control ${
          set.type === 'working' ? 'bg-raised font-bold' : 'text-[0.8125rem] text-muted'
        }`}
      >
        <span>{label}</span>
        <NotePencilIcon weight={set.note ? 'fill' : 'bold'} size={13} aria-hidden="true" className="text-muted" />
      </button>
      {set.measure === 'time' ? (
        <div className="col-span-2 w-full min-w-0">
          <DurationCell
            large
            label={text.timeAria(name)}
            seconds={liveSeconds ?? set.durationSeconds}
            suggested={suggested && liveSeconds === null}
            onChange={onDuration}
            onBlur={onCommit}
          />
        </div>
      ) : (
        <>
          {numeric('reps', 'numeric', text.repsAria(name), set.reps, set.hintReps)}
          {weight}
        </>
      )}
      {numeric('rir', 'numeric', text.rirAria(name), set.rir)}
      <button
        type="button"
        aria-label={text.saveSet(name)}
        aria-pressed={set.done}
        onClick={onToggleDone}
        className={`grid h-[52px] w-full place-items-center rounded-control border-[1.5px] ${
          set.done ? 'border-success bg-success text-paper' : 'border-border bg-surface hover:bg-raised'
        }`}
      >
        <CheckIcon weight="bold" size={22} aria-hidden="true" />
      </button>
      {noteOpen && (
        <input
          type="text"
          value={set.note}
          maxLength={500}
          placeholder={text.noteField}
          aria-label={text.noteAria(name)}
          onChange={(event) => onNote(event.target.value)}
          onBlur={onCommit}
          className="col-span-5 h-11 w-full rounded-field border-[1.5px] border-field-border bg-surface px-3 text-base"
        />
      )}
    </>
  );
};

export { SetRow };
export type { SetField };
