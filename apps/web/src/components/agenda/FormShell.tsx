'use client';

import type { CalendarEventDto } from '@app/shared';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';

const text = messages.agenda.form;

type FormProps = { onCancel: () => void; onSaved: (event: CalendarEventDto) => void };

type FormShellProps = FormProps & {
  /** The request to send, or null when something is missing (each field says what). */
  prepare: () => (() => Promise<CalendarEventDto>) | null;
  saved: string;
  submitText?: string;
  children: ReactNode;
};

// Two columns of fields, and what the API answered next to the button that asked.
const FormShell = ({ prepare, saved, submitText = text.save, onCancel, onSaved, children }: FormShellProps) => {
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useDialogLock(busy);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const send = prepare();
    if (!send) return;
    setBusy(true);
    try {
      const result = await send();
      notify(saved);
      onSaved(result);
    } catch (failure) {
      setError(toErrorMessage(failure));
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        {error && (
          <div className="mr-auto">
            <InlineError>{error}</InlineError>
          </div>
        )}
        <Button variant="secondary" disabled={busy} onClick={onCancel}>
          {messages.common.cancel}
        </Button>
        <Button type="submit" loading={busy} loadingText={text.saving}>
          {submitText}
        </Button>
      </div>
    </form>
  );
};

export { FormShell };
export type { FormProps };
