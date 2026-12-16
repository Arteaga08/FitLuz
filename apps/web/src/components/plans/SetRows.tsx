'use client';

import type { ExerciseMeasure, RoutineSet, SetType } from '@app/shared';
import { XIcon } from '@/components/icons/glyphs/XIcon';
import { fieldBox } from '@/components/ui/fieldClasses';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/ToastProvider';
import { LOAD_MAX, REPS_MAX } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';
import { DurationCell } from './DurationCell';

type SetRowsProps = {
  series: RoutineSet[];
  measure: ExerciseMeasure;
  onChange: (set: number, changes: Partial<RoutineSet>) => void;
  onRemove: (set: number) => void;
};

const text = messages.routineEditor;
const typeOptions = Object.entries(text.setTypes).map(([value, label]) => ({ value, label }));
const repsColumns = 'grid grid-cols-[minmax(0,2.6fr)_minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-center gap-1.5';
const timeColumns = 'grid grid-cols-[minmax(0,2.6fr)_minmax(0,2fr)_2.75rem] items-center gap-1.5';
const cell = `${fieldBox} h-11 min-w-0 !px-2 text-center`;

const SetRows = ({ series, measure, onChange, onRemove }: SetRowsProps) => {
  const notify = useToast();
  const timed = measure === 'time';
  const columns = timed ? timeColumns : repsColumns;

  return (
    <div className="flex flex-col gap-1.5">
      <div aria-hidden="true" className={`${columns} text-center text-[0.8125rem] text-muted`}>
        <span>{text.type}</span>
        {timed ? (
          <span>{text.duration}</span>
        ) : (
          <>
            <span>{text.reps}</span>
            <span>{text.load}</span>
          </>
        )}
      </div>
      {series.map((set, index) => (
        <div key={index} className={columns}>
          <Select
            label={text.setType(index + 1)}
            hideLabel
            options={typeOptions}
            value={set.type}
            onChange={(type) => onChange(index, { type: type as SetType })}
          />
          {timed ? (
            <DurationCell
              label={text.durationOf(index + 1)}
              seconds={set.durationSeconds}
              onChange={(durationSeconds) => onChange(index, { durationSeconds })}
            />
          ) : (
            <>
              <input
                aria-label={text.repsOf(index + 1)}
                maxLength={REPS_MAX}
                autoComplete="off"
                value={set.reps}
                onChange={(event) => onChange(index, { reps: event.target.value })}
                className={cell}
              />
              <input
                aria-label={text.loadOf(index + 1)}
                maxLength={LOAD_MAX}
                autoComplete="off"
                value={set.load}
                onChange={(event) => onChange(index, { load: event.target.value })}
                className={cell}
              />
            </>
          )}
          <button
            type="button"
            aria-label={text.removeSet(index + 1)}
            onClick={() => (series.length > 1 ? onRemove(index) : notify(text.keepOneSet))}
            className="grid size-11 place-items-center rounded-control hover:bg-raised"
          >
            <XIcon weight="bold" size={18} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
};

export { SetRows };
