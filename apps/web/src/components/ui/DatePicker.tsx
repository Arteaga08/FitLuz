'use client';

import { CalendarBlankIcon } from '@/components/icons/glyphs/CalendarBlankIcon';
import { useId, useRef, useState } from 'react';
import { formatCalendarDay, formatCompactDay } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { CalendarPanel } from './CalendarPanel';
import { Dialog } from './Dialog';
import { fieldBox, fieldLabel } from './fieldClasses';
import { InlineError } from './InlineError';

type DatePickerProps = {
  label: string;
  /** YYYY-MM-DD, or empty. */
  value: string;
  onChange: (value: string) => void;
  min: string;
  max: string;
  startWithYear?: boolean;
  error?: string | undefined;
  /** Some days only; the rest show but cannot be picked. */
  isAllowed?: (iso: string) => boolean;
  /** "14 mar 1994", for a field half a phone wide. */
  compact?: boolean;
};

// Our own calendar, never the system one. A small modal, so opening it does not move the form.
const DatePicker = ({ label, value, onChange, min, max, startWithYear = false, error, isAllowed, compact = false }: DatePickerProps) => {
  const id = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className={fieldLabel}>
        {label}
      </span>
      <button
        ref={trigger}
        type="button"
        id={`${id}-trigger`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-trigger`}
        data-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onClick={() => setOpen(!open)}
        className={`${fieldBox} flex h-11 items-center gap-2 text-left`}
      >
        <span className={`min-w-0 flex-1 truncate ${value ? '' : 'text-muted'}`}>
          {value ? (compact ? formatCompactDay : formatCalendarDay)(value) : messages.ui.chooseDay}
        </span>
        <CalendarBlankIcon weight="bold" size={18} aria-hidden="true" className="mr-1 shrink-0 text-muted" />
      </button>
      <Dialog open={open} onClose={close} title={label} narrow>
        <CalendarPanel
          value={value}
          initial={max}
          min={min}
          max={max}
          startWithYear={startWithYear}
          isAllowed={isAllowed}
          onPick={(iso) => {
            onChange(iso);
            close();
          }}
        />
      </Dialog>
      {error && <InlineError id={`${id}-error`}>{error}</InlineError>}
    </div>
  );
};

export { DatePicker };
