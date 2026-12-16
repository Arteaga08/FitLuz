'use client';

import type { LibraryTermDto } from '@app/shared';
import { CheckIcon } from '@/components/icons/glyphs/CheckIcon';
import { XIcon } from '@/components/icons/glyphs/XIcon';
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useDialogLock } from '@/components/ui/dialogLock';
import { fieldBox } from '@/components/ui/fieldClasses';
import { InlineError } from '@/components/ui/InlineError';
import { toErrorMessage } from '@/lib/api/client';
import { LIBRARY_TERM_NAME_MAX } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';
import { iconButton, quietButton } from './styles';

type RenameTermRowProps = {
  term: LibraryTermDto;
  rename: (name: string) => Promise<unknown>;
  onRenamed: () => void;
  onCancel: () => void;
};

const text = messages.library.terms;

// The name is edited in its own row, so she does not lose her place in the list.
const RenameTermRow = ({ term, rename, onRenamed, onCancel }: RenameTermRowProps) => {
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(term.name);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useDialogLock(busy);

  useEffect(() => input.current?.focus(), []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError(text.missingName);
    setBusy(true);
    setError('');
    try {
      await rename(name.trim());
      onRenamed();
    } catch (problem) {
      setError(toErrorMessage(problem));
      setBusy(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    // Only the renaming is cancelled, not the dialog around it.
    event.preventDefault();
    event.stopPropagation();
    onCancel();
  };

  return (
    <li className="py-2">
      <form method="post" noValidate onSubmit={submit} onKeyDown={onKeyDown} className="flex flex-col gap-1.5">
        <div className="flex min-h-[43px] items-center gap-2">
          <input
            ref={input}
            aria-label={text.newName}
            maxLength={LIBRARY_TERM_NAME_MAX}
            autoComplete="off"
            value={name}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => {
              setName(event.target.value);
              setError('');
            }}
            className={`${fieldBox} h-11 min-w-0 flex-1`}
          />
          <button type="button" aria-label={messages.common.cancel} disabled={busy} onClick={onCancel} className={quietButton}>
            <XIcon weight="bold" size={18} aria-hidden="true" />
          </button>
          <button
            type="submit"
            aria-label={text.saveName}
            disabled={busy}
            className={`${iconButton} bg-brand text-on-brand hover:enabled:bg-brand-hover`}
          >
            <CheckIcon weight="bold" size={18} aria-hidden="true" />
          </button>
        </div>
        {error && <InlineError id={errorId}>{error}</InlineError>}
      </form>
    </li>
  );
};

export { RenameTermRow };
