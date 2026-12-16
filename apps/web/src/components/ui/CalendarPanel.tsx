'use client';

import { CaretLeftIcon } from '@/components/icons/glyphs/CaretLeftIcon';
import { CaretRightIcon } from '@/components/icons/glyphs/CaretRightIcon';
import { useState } from 'react';
import { addMonths, clampIso, parts } from '@/lib/dates/calendar';
import { messages } from '@/lib/messages/es-MX';
import { CalendarChoices } from './CalendarChoices';
import { CalendarDays } from './CalendarDays';

type CalendarPanelProps = {
  value: string;
  initial: string;
  min: string;
  max: string;
  /** Birth dates start by the year: nobody wants to go back month by month. */
  startWithYear: boolean;
  onPick: (iso: string) => void;
  isAllowed?: ((iso: string) => boolean) | undefined;
  marked?: ((iso: string) => boolean) | undefined;
};

type View = 'years' | 'months' | 'days';

const pad = (value: number) => String(value).padStart(2, '0');
const arrow = 'grid size-11 shrink-0 place-items-center rounded-control hover:enabled:bg-border';

const CalendarPanel = ({ value, initial, min, max, startWithYear, onPick, isAllowed, marked }: CalendarPanelProps) => {
  const [view, setView] = useState<View>(startWithYear && !value ? 'years' : 'days');
  const [focused, setFocused] = useState(clampIso(value || initial, min, max));
  const [fromChoices, setFromChoices] = useState(false);
  const { year, month } = parts(focused);
  const title = `${messages.ui.months[month]} de ${year}`;
  const move = (iso: string) => setFocused(clampIso(iso, min, max));

  if (view === 'years') {
    const first = parts(min).year;
    const years = Array.from({ length: parts(max).year - first + 1 }, (_, index) => ({
      value: first + index,
      label: String(first + index),
    }));
    return (
      <CalendarChoices
        key="years"
        choices={years}
        current={year}
        columns="grid-cols-4"
        onPick={(picked) => {
          move(addMonths(focused, (picked - year) * 12));
          setView('months');
        }}
      />
    );
  }

  if (view === 'months') {
    const months = messages.ui.months.map((label, index) => ({
      value: index,
      label,
      disabled: `${year}-${pad(index + 1)}-31` < min || `${year}-${pad(index + 1)}-01` > max,
    }));
    return (
      <CalendarChoices
        key="months"
        choices={months}
        current={month}
        columns="grid-cols-3"
        onPick={(picked) => {
          move(addMonths(focused, picked - month));
          setFromChoices(true);
          setView('days');
        }}
      />
    );
  }

  return (
    <>
      <div className="flex items-center gap-1">
        <button type="button" aria-label={messages.ui.previous} onClick={() => move(addMonths(focused, -1))} className={arrow}>
          <CaretLeftIcon weight="bold" size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={messages.ui.chooseYear(title)}
          onClick={() => setView('years')}
          className="min-h-11 flex-1 rounded-control font-semibold hover:bg-border"
        >
          {title}
        </button>
        <button type="button" aria-label={messages.ui.next} onClick={() => move(addMonths(focused, 1))} className={arrow}>
          <CaretRightIcon weight="bold" size={16} aria-hidden="true" />
        </button>
      </div>
      <CalendarDays
        focused={focused}
        selected={value}
        min={min}
        max={max}
        autoFocus={fromChoices || Boolean(value)}
        onFocusDay={setFocused}
        onPick={onPick}
        isAllowed={isAllowed}
        marked={marked}
      />
    </>
  );
};

export { CalendarPanel };
