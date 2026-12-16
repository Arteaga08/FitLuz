'use client';

import { useState } from 'react';
import { fieldBox } from '@/components/ui/fieldClasses';
import { amountOf, parseDuration, unitOf, type DurationUnit } from '@/lib/library/duration';
import { messages } from '@/lib/messages/es-MX';

type DurationCellProps = {
  label: string;
  seconds: number | null;
  onChange: (seconds: number | null) => void;
  /** The value is only a suggestion (the target of the plan): dashed and muted until it is typed. */
  suggested?: boolean;
  /** Fields of the workout are taller and bolder than those of the editor. */
  large?: boolean;
  onBlur?: () => void;
};

const text = messages.routineEditor;
const UNITS: DurationUnit[] = ['seg', 'min'];

// The time target of one set: a number and its unit, seconds or minutes. It is stored in seconds.
const DurationCell = ({ label, seconds, onChange, suggested = false, large = false, onBlur }: DurationCellProps) => {
  const [typed, setTyped] = useState<string | null>(null);
  const [chosen, setChosen] = useState<DurationUnit | null>(null);
  const unit = chosen ?? unitOf(seconds);
  const amount = typed ?? amountOf(seconds, unit);

  const change = (nextAmount: string, nextUnit: DurationUnit) => {
    setTyped(nextAmount);
    setChosen(nextUnit);
    onChange(parseDuration(nextAmount, nextUnit));
  };

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <input
        aria-label={label}
        inputMode="decimal"
        maxLength={7}
        autoComplete="off"
        value={amount}
        onChange={(event) => change(event.target.value, unit)}
        onBlur={() => {
          setTyped(null);
          onBlur?.();
        }}
        className={`${fieldBox} min-w-0 flex-1 !px-2 text-center ${large ? 'h-[52px] text-xl tabular-nums' : 'h-11'} ${
          suggested ? 'border-dashed font-normal text-muted' : large ? 'font-bold' : ''
        }`}
      />
      {large ? (
        <button
          type="button"
          aria-label={`${text.durationUnit}: ${unit}`}
          // The field keeps focus, so what is typed is not rewritten by the blur before the unit changes.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => change(amount, unit === 'seg' ? 'min' : 'seg')}
          className="h-[52px] w-14 shrink-0 cursor-pointer rounded-control bg-brand-soft text-base font-semibold text-brand-strong"
        >
          {unit}
        </button>
      ) : (
        <div role="group" aria-label={text.durationUnit} className="flex h-11 shrink-0 overflow-hidden rounded-control border border-border">
          {UNITS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={unit === option}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => change(amount, option)}
              className={`min-w-10 cursor-pointer px-2 text-[0.8125rem] ${unit === option ? 'bg-brand-soft font-semibold text-brand-strong' : 'text-muted hover:bg-raised'}`}
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export { DurationCell };
