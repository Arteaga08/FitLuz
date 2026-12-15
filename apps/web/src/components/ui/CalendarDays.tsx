'use client';

import { useEffect, useRef, type KeyboardEvent } from 'react';
import { addDays, addMonths, clampIso, monthGrid, parts, weekday } from '@/lib/dates/calendar';
import { formatCalendarDay } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';

type CalendarDaysProps = {
  focused: string;
  selected: string;
  min: string;
  max: string;
  autoFocus: boolean;
  onFocusDay: (iso: string) => void;
  onPick: (iso: string) => void;
  /** Some days only, like the ones with a record. The others can be walked over but not picked. */
  isAllowed?: ((iso: string) => boolean) | undefined;
  /** Days that get a dot, like the ones she trained. It is also said to a screen reader. */
  marked?: ((iso: string) => boolean) | undefined;
};

const nextDay = (key: string, shift: boolean, day: string): string | null => {
  switch (key) {
    case 'ArrowLeft':
      return addDays(day, -1);
    case 'ArrowRight':
      return addDays(day, 1);
    case 'ArrowUp':
      return addDays(day, -7);
    case 'ArrowDown':
      return addDays(day, 7);
    case 'Home':
      return addDays(day, -weekday(day));
    case 'End':
      return addDays(day, 6 - weekday(day));
    case 'PageUp':
      return addMonths(day, shift ? -12 : -1);
    case 'PageDown':
      return addMonths(day, shift ? 12 : 1);
    default:
      return null;
  }
};

// One month. Only the focused day is reachable with Tab; arrows move between days.
const CalendarDays = ({ focused, selected, min, max, autoFocus, onFocusDay, onPick, isAllowed, marked }: CalendarDaysProps) => {
  const button = useRef<HTMLButtonElement>(null);
  const moved = useRef(autoFocus);

  useEffect(() => {
    if (moved.current) button.current?.focus();
    moved.current = false;
  }, [focused]);

  const onKeyDown = (event: KeyboardEvent) => {
    const target = nextDay(event.key, event.shiftKey, focused);
    if (!target) return;
    event.preventDefault();
    moved.current = true;
    onFocusDay(clampIso(target, min, max));
  };

  return (
    <table role="grid" className="w-full border-collapse text-center" onKeyDown={onKeyDown}>
      <thead>
        <tr>
          {messages.ui.weekdays.map((letter, index) => (
            <th key={index} scope="col" abbr={messages.ui.weekdayNames[index]} className="py-1 text-[0.8125rem] text-muted">
              {letter}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {monthGrid(focused).map((week, row) => (
          <tr key={row}>
            {week.map((day, column) => (
              <td key={column} className="p-px">
                {day && (
                  <button
                    ref={day === focused ? button : undefined}
                    type="button"
                    data-autofocus={day === focused || undefined}
                    tabIndex={day === focused ? 0 : -1}
                    disabled={day < min || day > max}
                    aria-disabled={(isAllowed && !isAllowed(day)) || undefined}
                    aria-pressed={day === selected}
                    aria-label={`${formatCalendarDay(day)}${marked?.(day) ? messages.records.withTraining : ''}`}
                    onClick={() => (!isAllowed || isAllowed(day)) && onPick(day)}
                    className="relative h-10 w-full rounded-control hover:enabled:bg-border aria-disabled:cursor-not-allowed aria-disabled:text-muted aria-disabled:opacity-45 aria-disabled:hover:bg-transparent! aria-pressed:bg-brand aria-pressed:font-semibold aria-pressed:text-on-brand"
                  >
                    {parts(day).day}
                    {marked?.(day) && (
                      <span aria-hidden="true" className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-brand-strong" />
                    )}
                  </button>
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export { CalendarDays };
