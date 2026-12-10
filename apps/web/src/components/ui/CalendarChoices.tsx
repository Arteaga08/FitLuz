'use client';

import { useEffect, useRef } from 'react';

type CalendarChoicesProps = {
  choices: { value: number; label: string; disabled?: boolean }[];
  current: number;
  columns: string;
  onPick: (value: number) => void;
};

// The year and month steps of the calendar, to reach a date decades away in three taps.
const CalendarChoices = ({ choices, current, columns, onPick }: CalendarChoicesProps) => {
  const selected = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    selected.current?.scrollIntoView?.({ block: 'center' });
    selected.current?.focus();
  }, []);

  return (
    <div className={`grid max-h-60 gap-1 overflow-auto overscroll-contain p-0.5 ${columns}`}>
      {choices.map((choice) => (
        <button
          key={choice.value}
          ref={choice.value === current ? selected : undefined}
          type="button"
          data-autofocus={choice.value === current || undefined}
          disabled={choice.disabled}
          aria-pressed={choice.value === current}
          onClick={() => onPick(choice.value)}
          className="min-h-11 rounded-control hover:enabled:bg-border aria-pressed:bg-brand aria-pressed:font-semibold aria-pressed:text-on-brand"
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
};

export { CalendarChoices };
