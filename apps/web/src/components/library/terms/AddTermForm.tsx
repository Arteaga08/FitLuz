'use client';

import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { useId, useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { useDialogLock } from '@/components/ui/dialogLock';
import { fieldBox, fieldLabel } from '@/components/ui/fieldClasses';
import { InlineError } from '@/components/ui/InlineError';
import { toErrorMessage } from '@/lib/api/client';
import { LIBRARY_TERM_NAME_MAX } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';

type AddTermFormProps = {
  placeholder: string;
  create: (name: string) => Promise<unknown>;
  onAdded: () => void;
  /** Shown above the field when it stands in for a select of an empty list. */
  label?: string;
  /** What the surrounding form has to say about this field. */
  error?: string | undefined;
};

const text = messages.library.terms;

// Not a <form>: it also lives inside the exercise form, and forms cannot be nested.
const AddTermForm = ({ placeholder, create, onAdded, label, error: outerError }: AddTermFormProps) => {
  const id = useId();
  const errorId = `${id}-error`;
  const [name, setName] = useState('');
  const [ownError, setError] = useState('');
  const error = ownError || outerError;
  const [busy, setBusy] = useState(false);
  useDialogLock(busy);

  const submit = async () => {
    if (busy) return;
    if (!name.trim()) return setError(text.missingName);
    setBusy(true);
    setError('');
    try {
      await create(name.trim());
      setName('');
      onAdded();
    } catch (problem) {
      setError(toErrorMessage(problem));
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter') return;
    // Enter adds the term; it must not save the form around it.
    event.preventDefault();
    void submit();
  };

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className={fieldLabel}>
          {label}
        </label>
      )}
      <div className="flex gap-2">
        <input
          id={id}
          aria-label={label ? undefined : placeholder}
          placeholder={placeholder}
          maxLength={LIBRARY_TERM_NAME_MAX}
          autoComplete="off"
          value={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            setName(event.target.value);
            setError('');
          }}
          onKeyDown={onKeyDown}
          className={`${fieldBox} h-11 min-w-0 flex-1`}
        />
        <Button variant="secondary" loading={busy} loadingText={text.adding} onClick={() => void submit()}>
          <PlusIcon weight="bold" size={18} aria-hidden="true" />
          {text.add}
        </Button>
      </div>
      {error && <InlineError id={errorId}>{error}</InlineError>}
    </div>
  );
};

export { AddTermForm };
