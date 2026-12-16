'use client';

import { CheckCircleIcon } from '@/components/icons/glyphs/CheckCircleIcon';
import { XIcon } from '@/components/icons/glyphs/XIcon';
import { useEffect } from 'react';
import { messages } from '@/lib/messages/es-MX';

const TOAST_MS = 5000;

// The live region stays mounted while empty, otherwise screen readers miss the first message.
const Toast = ({ message, onDismiss }: { message: string | null; onDismiss: () => void }) => {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, TOAST_MS);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  return (
    <div role="status" aria-live="polite" className="fixed inset-x-3 bottom-[100px] z-40 flex justify-center">
      {message && (
        <div className="flex animate-enter items-center gap-2.5 rounded-control bg-raised py-1 pr-1 pl-4 shadow-menu">
          <CheckCircleIcon weight="bold" size={20} aria-hidden="true" className="shrink-0 text-success" />
          <span className="font-semibold">{message}</span>
          <button
            type="button"
            aria-label={messages.common.dismiss}
            onClick={onDismiss}
            className="grid size-11 shrink-0 place-items-center rounded-control hover:bg-border"
          >
            <XIcon weight="bold" size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};

export { Toast, TOAST_MS };
