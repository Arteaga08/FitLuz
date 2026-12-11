'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { fieldBox, fieldLabel } from './fieldClasses';
import { useFloatingList } from './useFloatingList';

type Suggestion = { id: string; label: string; hint?: string };

type ComboboxProps = {
  /** Only read aloud unless `showLabel`: the column or the row already says what the field is. */
  label: string;
  showLabel?: boolean;
  /** Which suggestion she chose, when the text alone does not say it. */
  onPick?: (suggestion: Suggestion) => void;
  value: string;
  onChange: (value: string) => void;
  suggestions: readonly Suggestion[];
  onOpenChange: (open: boolean) => void;
  placeholder?: string;
  maxLength?: number;
  invalid?: boolean;
  describedBy?: string | undefined;
};

// The suggestions have a portion beside the name, so they do not shrink to a narrow field.
const LIST_MIN_WIDTH = 240;

// Free text with help: what she types stays, picking a suggestion is optional.
const Combobox = ({ label, showLabel = false, onPick, value, onChange, suggestions, onOpenChange, placeholder, maxLength, invalid, describedBy }: ComboboxProps) => {
  const id = useId();
  const [open, setOpen] = useState(false);
  /** -1: nothing highlighted, so Enter keeps what was typed. */
  const [active, setActive] = useState(-1);
  const list = useRef<HTMLUListElement>(null);
  const shown = open && suggestions.length > 0;

  const show = (next: boolean) => {
    setOpen(next);
    setActive(-1);
    onOpenChange(next);
  };

  const field = useRef<HTMLInputElement>(null);
  useFloatingList(field, list, shown, LIST_MIN_WIDTH);

  const pick = (index: number) => {
    const found = suggestions[index];
    if (!found) return;
    onChange(found.label);
    onPick?.(found);
    show(false);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!shown) return show(true);
      const next = event.key === 'ArrowDown' ? Math.min(active + 1, suggestions.length - 1) : Math.max(active - 1, 0);
      setActive(next);
      list.current?.children[next]?.scrollIntoView?.({ block: 'nearest' });
    } else if (event.key === 'Enter' && shown && active >= 0) {
      event.preventDefault();
      pick(active);
    } else if (event.key === 'Escape' && shown) {
      // Only the list closes, not the dialog around it.
      event.preventDefault();
      event.stopPropagation();
      show(false);
    }
  };

  return (
    <div className="relative min-w-0">
      {showLabel && (
        <label htmlFor={`${id}-input`} className={`${fieldLabel} mb-1.5 block cursor-text`}>
          {label}
        </label>
      )}
      <input
        id={`${id}-input`}
        ref={field}
        role="combobox"
        aria-label={showLabel ? undefined : label}
        aria-expanded={shown}
        aria-controls={shown ? `${id}-list` : undefined}
        aria-autocomplete="list"
        aria-activedescendant={shown && active >= 0 ? `${id}-option-${active}` : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        placeholder={placeholder}
        maxLength={maxLength}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          show(true);
        }}
        onClick={() => show(true)}
        onKeyDown={onKeyDown}
        // However the focus leaves: Tab, a tap elsewhere or the arrows of a phone keyboard.
        onBlur={() => show(false)}
        className={`${fieldBox} h-11 min-w-0 ${showLabel ? '' : '!px-2 text-center'}`}
      />
      {shown && (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          // A press on the list must not take the focus from the field.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute top-full left-0 z-10 mt-1 max-h-56 w-full min-w-60 overflow-auto rounded-control bg-raised p-1.5 shadow-menu"
        >
          {suggestions.map((suggestion, index) => (
            <li
              key={suggestion.id}
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={index === active}
              onClick={() => pick(index)}
              onPointerMove={() => setActive(index)}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-control px-3 ${index === active ? 'bg-border' : ''}`}
            >
              <span className="min-w-0 flex-1 break-words">{suggestion.label}</span>
              {suggestion.hint && <span className="shrink-0 text-[0.8125rem] text-muted">{suggestion.hint}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export { Combobox };
