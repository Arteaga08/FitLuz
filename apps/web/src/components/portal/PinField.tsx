'use client';

import { useId, useRef, type FormEvent, type KeyboardEvent } from 'react';
import { CODE_LENGTH } from '@/components/ui/CodeField';
import { InlineError } from '@/components/ui/InlineError';
import { messages } from '@/lib/messages/es-MX';

type PinFieldProps = {
  label: string;
  name: string;
  value: string;
  onValueChange: (digits: string) => void;
  error?: string;
};

const positions = Array.from({ length: CODE_LENGTH }, (_, index) => index);

// One box per digit. The value is a plain string without gaps, so typing in a later box fills the next free one.
// Hidden as it is typed: the phone is often used in a gym.
const PinField = ({ label, name, value, onValueChange, error }: PinFieldProps) => {
  const errorId = useId();
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const focusBox = (index: number) => boxes.current[Math.max(0, Math.min(index, CODE_LENGTH - 1))]?.focus();
  const remove = (index: number) => onValueChange(value.slice(0, index) + value.slice(index + 1));

  const input = (index: number) => (event: FormEvent<HTMLInputElement>) => {
    const raw = event.currentTarget.value;
    if (!raw) return remove(index);
    const current = value[index] ?? '';
    let digits = raw.replace(/\D/g, '');
    // The box already had a digit that was not selected: only what was added counts.
    if (current && digits.length === 2) {
      // A seventh digit is ignored instead of replacing the sixth.
      if (index === CODE_LENGTH - 1 && digits.startsWith(current)) return;
      digits = digits.replace(current, '');
    }
    if (!digits) return;
    // More than one digit is a pasted PIN.
    const start = Math.min(index, value.length);
    const next = value.slice(0, start) + digits + value.slice(start + digits.length);
    onValueChange(next.slice(0, CODE_LENGTH));
    focusBox(start + digits.length);
  };

  const keyDown = (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      focusBox(index + (event.key === 'ArrowLeft' ? -1 : 1));
    }
    // On an empty box, Backspace erases the digit before it.
    if (event.key === 'Backspace' && !value[index] && index > 0) {
      event.preventDefault();
      focusBox(index - 1);
      remove(index - 1);
    }
  };

  return (
    <fieldset aria-describedby={error ? errorId : undefined} className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-[0.8125rem] font-semibold">{label}</legend>
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {positions.map((index) => (
          <input
            key={index}
            ref={(box) => {
              boxes.current[index] = box;
            }}
            type="password"
            name={`${name}-${index + 1}`}
            // `pattern` makes older iPhones open the number pad.
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            aria-label={messages.patient.access.digit(index + 1, CODE_LENGTH)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            value={value[index] ?? ''}
            // Not onChange: React skips it when the typed digit is the one already there, and focus must still move.
            onInput={input(index)}
            onKeyDown={keyDown(index)}
            onFocus={(event) => event.target.select()}
            className="h-13 w-full min-w-0 rounded-control border-[1.5px] border-field-border bg-surface text-center text-xl text-ink hover:border-muted aria-invalid:border-error"
          />
        ))}
      </div>
      {error && <InlineError id={errorId}>{error}</InlineError>}
    </fieldset>
  );
};

export { PinField };
