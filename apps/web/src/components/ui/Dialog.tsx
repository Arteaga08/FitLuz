'use client';

import { XIcon } from '@/components/icons/glyphs/XIcon';
import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { messages } from '@/lib/messages/es-MX';
import { DialogLockContext } from './dialogLock';
import { ToastHost } from './ToastProvider';

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Where the box sits; centered by default. */
  className?: string;
  /** A wide box for a whole record. */
  wide?: boolean;
  /** A small box for one choice, like a day. */
  narrow?: boolean;
  /** A long form: one height, so what changes inside does not move the box. */
  tall?: boolean;
  /** Shown under the title, and kept in place while the body scrolls. */
  header?: ReactNode;
  /** Forms keep what was typed: a click outside does not close them. */
  keepOnBackdrop?: boolean;
  /** A request is on its way: nothing closes the dialog until it answers. */
  busy?: boolean;
  /** There is something to lose: closing asks here instead of closing. */
  onLeave?: (() => void) | undefined;
  children: ReactNode;
};

// A native modal dialog: the browser traps focus, closes with Escape and gives focus back to the trigger.
// It stays mounted while closed, otherwise that focus return is lost.
const Dialog = ({ open, onClose, title, className = 'm-auto', wide = false, narrow = false, tall = false, header, keepOnBackdrop = false, busy = false, onLeave, children }: DialogProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [contentBusy, setContentBusy] = useState(false);
  const locked = busy || contentBusy;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // The content mounted while the dialog was still hidden, where nothing can take focus.
      const start = dialog.querySelector<HTMLElement>('[data-autofocus]');
      start?.scrollIntoView?.({ block: 'nearest' });
      start?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // On the document: the button that was pressed is disabled now, so focus may have left the dialog.
  useEffect(() => {
    if (!locked) return;
    const holdEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') event.preventDefault();
    };
    document.addEventListener('keydown', holdEscape, true);
    return () => document.removeEventListener('keydown', holdEscape, true);
  }, [locked]);

  // The content fills the box, so a click whose target is the dialog itself landed on the backdrop.
  const closeOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (!keepOnBackdrop && !locked && event.target === event.currentTarget) event.currentTarget.close();
  };

  // A record has one height, so changing tabs does not make it jump; what does not fit scrolls.
  const size = wide
    ? 'h-[calc(100dvh-24px)] md:h-[min(660px,calc(100dvh-24px))] w-[min(980px,calc(100vw-24px))]'
    : narrow
      ? 'w-[min(344px,calc(100vw-24px))]'
      : tall
        ? 'h-[min(780px,calc(100dvh-24px))] w-[min(720px,calc(100vw-24px))]'
        : 'w-[min(560px,calc(100vw-24px))]';

  return (
    <dialog
      ref={ref}
      aria-modal="true"
      aria-labelledby={titleId}
      // A dialog opened from inside this one must not close it too.
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onClick={closeOnBackdrop}
      onCancel={(event) => {
        if (locked) event.preventDefault();
        else if (onLeave && event.target === event.currentTarget) {
          event.preventDefault();
          onLeave();
        }
      }}
      // The browser stops honoring a held "cancel" after the first one, so Escape is also held here.
      onKeyDown={(event) => {
        if (!onLeave || locked || event.key !== 'Escape' || event.defaultPrevented) return;
        if ((event.target as Element).closest('dialog') !== event.currentTarget) return;
        event.preventDefault();
        onLeave();
      }}
      className={`max-h-[calc(100dvh-24px)] ${size} flex-col rounded-panel bg-surface text-ink shadow-dialog backdrop:bg-backdrop open:flex open:animate-enter ${className}`}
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
              disabled={locked}
              onClick={() => (onLeave ? onLeave() : ref.current?.close())}
              className="grid size-11 shrink-0 place-items-center rounded-control hover:enabled:bg-raised"
            >
              <XIcon weight="bold" size={20} aria-hidden="true" />
            </button>
          </div>
          {header && <div className="px-5 pb-3">{header}</div>}
          <div className="min-h-0 overflow-auto overscroll-contain px-5 pt-1 pb-5">
            <DialogLockContext value={setContentBusy}>{children}</DialogLockContext>
          </div>
          <ToastHost />
        </div>
      )}
    </dialog>
  );
};

export { Dialog };
