'use client';

import { CaretDownIcon } from '@/components/icons/glyphs/CaretDownIcon';
import { CheckIcon } from '@/components/icons/glyphs/CheckIcon';
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { messages } from '@/lib/messages/es-MX';
import { fieldBox, fieldLabel } from './fieldClasses';
import { InlineError } from './InlineError';
import { useDismiss } from './useDismiss';
import { useFloatingList } from './useFloatingList';

type Option = { value: string; label: string };

type ListboxFieldProps = {
  label: string;
  options: Option[];
  selected: string[];
  onPick: (value: string) => void;
  multiple?: boolean;
  placeholder?: string;
  error?: string | undefined;
  /** The label is only read aloud: what is picked already says what the control is, like a filter. */
  hideLabel?: boolean;
};

// Our own dropdown, never the system list. It opens downwards.
const ListboxField = ({
  label,
  options,
  selected,
  onPick,
  multiple = false,
  placeholder = messages.ui.choose,
  error,
  hideLabel = false,
}: ListboxFieldProps) => {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const close = useCallback(() => setOpen(false), []);
  useDismiss(root, open, close);
  useFloatingList(trigger, list, open);

  // A long list opens on what is picked. Only the list scrolls, not the dialog around it.
  useEffect(() => {
    const element = list.current;
    if (!open || !element) return;
    element.focus({ preventScroll: true });
    const current = element.querySelector<HTMLElement>('[aria-selected="true"]');
    if (current) element.scrollTop = current.offsetTop - (element.clientHeight - current.offsetHeight) / 2;
  }, [open]);

  const highlight = (index: number) => {
    setActive(index);
    list.current?.children[index]?.scrollIntoView?.({ block: 'nearest' });
  };

  const show = () => {
    const first = options.findIndex((option) => selected.includes(option.value));
    setActive(Math.max(first, 0));
    setOpen(true);
  };

  const giveBackFocus = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const pick = (index: number) => {
    const option = options[index];
    if (!option) return;
    onPick(option.value);
    if (!multiple) giveBackFocus();
  };

  const onListKeyDown = (event: KeyboardEvent) => {
    const last = options.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
    };
    const move = moves[event.key];

    if (move !== undefined) {
      event.preventDefault();
      highlight(move);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pick(active);
    } else if (event.key === 'Escape') {
      // Only the list closes, not the dialog around it.
      event.preventDefault();
      event.stopPropagation();
      giveBackFocus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    } else if (event.key.length === 1) {
      const letter = event.key.toLocaleLowerCase('es-MX');
      const found = options.findIndex((option) => option.label.toLocaleLowerCase('es-MX').startsWith(letter));
      if (found >= 0) highlight(found);
    }
  };

  const text = options
    .filter((option) => selected.includes(option.value))
    .map((option) => option.label)
    .join(', ');

  return (
    <div ref={root} className="relative flex flex-col gap-1.5">
      <span id={`${id}-label`} className={hideLabel ? 'sr-only' : fieldLabel}>
        {label}
      </span>
      <button
        ref={trigger}
        type="button"
        id={`${id}-trigger`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-trigger`}
        data-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          show();
        }}
        className={`${fieldBox} flex h-11 items-center gap-2 text-left`}
      >
        <span className={`min-w-0 flex-1 truncate ${text ? '' : 'text-muted'}`}>{text || placeholder}</span>
        <CaretDownIcon weight="bold" size={16} aria-hidden="true" className="mr-1 shrink-0 text-muted" />
      </button>
      {open && (
        <ul
          ref={list}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={`${id}-label`}
          aria-multiselectable={multiple || undefined}
          aria-activedescendant={`${id}-option-${active}`}
          onKeyDown={onListKeyDown}
          className="absolute top-full right-0 left-0 z-10 mt-1 max-h-60 overflow-auto rounded-control bg-raised p-1.5 shadow-menu"
        >
          {options.map((option, index) => {
            const isSelected = selected.includes(option.value);
            return (
              <li
                key={option.value}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={isSelected}
                onClick={() => pick(index)}
                onPointerMove={() => setActive(index)}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-control px-3 ${
                  index === active ? 'bg-border' : isSelected ? 'bg-brand-soft' : ''
                }`}
              >
                <span className="min-w-0 flex-1">{option.label}</span>
                {isSelected && <CheckIcon weight="bold" size={16} aria-hidden="true" className="text-brand-strong" />}
              </li>
            );
          })}
        </ul>
      )}
      {error && <InlineError id={`${id}-error`}>{error}</InlineError>}
    </div>
  );
};

export { ListboxField };
export type { Option };
