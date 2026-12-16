'use client';

import type { LibraryTermDto } from '@app/shared';
import { ArchiveIcon } from '@/components/icons/glyphs/ArchiveIcon';
import { ArrowCounterClockwiseIcon } from '@/components/icons/glyphs/ArrowCounterClockwiseIcon';
import { PencilSimpleIcon } from '@/components/icons/glyphs/PencilSimpleIcon';
import { useState } from 'react';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { quietButton } from './styles';

type TermRowProps = {
  term: LibraryTermDto;
  /** Unknown while the exercises are loading. */
  count: number | undefined;
  onRename: () => void;
  toggle: () => Promise<unknown>;
  onToggled: () => void;
};

const text = messages.library.terms;

const TermRow = ({ term, count, onRename, toggle, onToggled }: TermRowProps) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useDialogLock(busy);
  const ToggleIcon = term.active ? ArchiveIcon : ArrowCounterClockwiseIcon;

  const flip = async () => {
    setBusy(true);
    setError('');
    try {
      await toggle();
      onToggled();
    } catch (problem) {
      setError(toErrorMessage(problem));
    } finally {
      setBusy(false);
    }
  };

  const details = [count === undefined ? '' : text.count(count), term.active ? '' : text.archived];

  return (
    <li className="py-2">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className={`block truncate font-semibold ${term.active ? '' : 'text-muted'}`}>{term.name}</span>
          {/* The blank keeps the row at its height until the count arrives. */}
          <span className="block text-[0.8125rem] text-muted">{details.filter(Boolean).join(' · ') || ' '}</span>
        </span>
        <button type="button" aria-label={text.rename(term.name)} onClick={onRename} className={quietButton}>
          <PencilSimpleIcon weight="bold" size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={term.active ? text.archive(term.name) : text.restore(term.name)}
          disabled={busy}
          onClick={() => void flip()}
          className={quietButton}
        >
          <ToggleIcon weight="bold" size={18} aria-hidden="true" />
        </button>
      </div>
      {error && <InlineError>{error}</InlineError>}
    </li>
  );
};

export { TermRow };
