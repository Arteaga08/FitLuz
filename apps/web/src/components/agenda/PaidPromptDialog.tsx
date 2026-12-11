'use client';

import type { CalendarEventDto } from '@app/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { InlineError } from '@/components/ui/InlineError';
import { useToast } from '@/components/ui/ToastProvider';
import { markAttended } from '@/lib/agenda/markAttended';
import { calendarApi } from '@/lib/api/calendar';
import { toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { formatMoney } from '@/lib/patients/format';

const text = messages.agenda.paid;

type PaidPromptDialogProps = {
  event: CalendarEventDto;
  onChanged: (event: CalendarEventDto) => void;
  onClose: () => void;
};

// Mounted only while asking, so every question starts clean.
const PaidPromptDialog = ({ event, onChanged, onClose }: PaidPromptDialogProps) => {
  const notify = useToast();
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null);
  const [error, setError] = useState('');
  const [paymentFailed, setPaymentFailed] = useState(false);

  const finish = (updated: CalendarEventDto, message: string) => {
    notify(message);
    onChanged(updated);
    onClose();
  };

  const answer = async (paid: boolean) => {
    setError('');
    setBusy(paid ? 'yes' : 'no');
    try {
      const result = await markAttended(event.id, paid);
      if (!result.paymentFailed) return finish(result.event, paid ? text.attendedPaid : text.attendedPending);
      onChanged(result.event);
      setPaymentFailed(true);
      setError(text.failed);
    } catch (failure) {
      setError(toErrorMessage(failure));
    }
    setBusy(null);
  };

  const retry = async () => {
    setError('');
    setBusy('yes');
    try {
      finish(await calendarApi.setPayment(event.id, 'paid'), text.saved);
    } catch (failure) {
      setError(`${text.failed} ${toErrorMessage(failure)}`);
      setBusy(null);
    }
  };

  return (
    <Dialog open onClose={onClose} title={text.title} busy={busy !== null} keepOnBackdrop>
      <p>{text.text(formatMoney(event.feeCents ?? 0))}</p>
      {error && (
        <div className="mt-3">
          <InlineError>{error}</InlineError>
        </div>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {paymentFailed ? (
          <>
            <Button variant="secondary" disabled={busy !== null} onClick={onClose}>
              {messages.common.close}
            </Button>
            <Button loading={busy !== null} loadingText={text.saving} onClick={retry}>
              {text.retry}
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" disabled={busy !== null} loading={busy === 'no'} loadingText={text.saving} onClick={() => answer(false)}>
              {text.no}
            </Button>
            <Button data-autofocus disabled={busy !== null} loading={busy === 'yes'} loadingText={text.saving} onClick={() => answer(true)}>
              {text.yes}
            </Button>
          </>
        )}
      </div>
    </Dialog>
  );
};

export { PaidPromptDialog };
