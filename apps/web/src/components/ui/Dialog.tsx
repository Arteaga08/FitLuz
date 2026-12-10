'use client';

import { XIcon } from '@phosphor-icons/react/ssr';
import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { messages } from '@/lib/messages/es-MX';

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Where the box sits; centered by default. */
  className?: string;
  children: ReactNode;
};

// A native modal dialog: the browser traps focus, closes with Escape and gives focus back to the trigger.
// It stays mounted while closed, otherwise that focus return is lost.
const Dialog = ({ open, onClose, title, className = 'm-auto', children }: DialogProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // The content fills the box, so a click whose target is the dialog itself landed on the backdrop.
  const closeOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  };

  return (
    <dialog
      ref={ref}
      aria-modal="true"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={closeOnBackdrop}
      className={`max-h-[calc(100dvh-24px)] w-[min(560px,calc(100vw-24px))] flex-col rounded-panel bg-surface text-ink shadow-dialog backdrop:bg-backdrop open:flex open:animate-enter ${className}`}
    >
      {open && (
        <div className="flex min-h-0 flex-col">
          <div className="flex items-center gap-3 px-5 pt-5 pb-3">
            <h2 id={titleId} className="min-w-0 flex-1 text-lg font-semibold">
              {title}
            </h2>
            <button
              type="button"
              aria-label={messages.common.close}
              onClick={() => ref.current?.close()}
              className="grid size-11 shrink-0 place-items-center rounded-control hover:bg-raised"
            >
              <XIcon weight="bold" size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="min-h-0 overflow-auto overscroll-contain px-5 pt-1 pb-5">{children}</div>
        </div>
      )}
    </dialog>
  );
};

export { Dialog };
