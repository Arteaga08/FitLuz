'use client';

import type { CalendarEventDto } from '@app/shared';
import { CheckIcon } from '@/components/icons/glyphs/CheckIcon';
import { useState } from 'react';
import { useAgendaActions } from '@/components/agenda/AgendaProvider';
import { StatusChip } from '@/components/agenda/EventChips';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { useToast } from '@/components/ui/ToastProvider';
import { owesPayment } from '@/lib/agenda/appointmentActions';
import { calendarApi } from '@/lib/api/calendar';
import { ApiError, toErrorMessage } from '@/lib/api/client';
import { formatDayMonth, formatInstant } from '@/lib/dates/format';
import { zonedParts } from '@/lib/dates/zonedTime';
import { messages } from '@/lib/messages/es-MX';
import { formatMoney } from '@/lib/patients/format';

const text = messages.agenda;

/** The year is only said when it is not this one. */
const whenOf = (startAt: string) => {
  const { day, time } = zonedParts(startAt);
  return day.slice(0, 4) === zonedParts(new Date()).day.slice(0, 4)
    ? `${formatDayMonth(startAt)}, ${time}`
    : formatInstant(startAt);
};

const AppointmentRow = ({ event: listed, label }: { event: CalendarEventDto; label: string | undefined }) => {
  const notify = useToast();
  const { openEvent, changed } = useAgendaActions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // What the API answered to "Marcar pagada" counts until the list is read again, even if that fails.
  const [saved, setSaved] = useState<CalendarEventDto>();
  const event = listed.paymentStatus === 'paid' ? listed : (saved ?? listed);
  const owes = owesPayment(event);
  useDialogLock(busy);

  const markPaid = async () => {
    setError('');
    setBusy(true);
    try {
      setSaved(await calendarApi.setPayment(event.id, 'paid'));
      notify(text.paid.saved);
      changed();
    } catch (failure) {
      setError(toErrorMessage(failure));
      // It had already changed somewhere else: what is on screen is old.
      if (failure instanceof ApiError && failure.status === 409) changed();
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => openEvent(event)}
          className="flex min-h-11 min-w-0 flex-1 basis-60 flex-wrap items-center gap-x-3 gap-y-1.5 rounded-control px-1 py-1 text-left hover:bg-surface"
        >
          <span className="min-w-0 flex-1 basis-40">
            <span className="block">{whenOf(event.startAt)}</span>
            {label && <span className="block text-[0.8125rem] text-muted">{label}</span>}
          </span>
          {/* The chips sit on a card of their own colour. */}
          <span className="flex flex-wrap items-center gap-1.5 [&>span]:bg-surface">
            <StatusChip status={event.status} />
            {event.paymentStatus === 'paid' && (event.feeCents ?? 0) > 0 && <Chip tone="ok">{text.appointment.paid}</Chip>}
            {owes && <Chip tone="bad">{text.visits.unpaid}</Chip>}
          </span>
          <span className="ml-auto min-w-16 text-right font-semibold">{formatMoney(event.feeCents ?? 0)}</span>
        </button>
        {owes && (
          <Button variant="secondary" loading={busy} loadingText={text.appointment.saving} onClick={markPaid}>
            <CheckIcon weight="bold" size={18} aria-hidden="true" />
            {text.appointment.markPaid}
          </Button>
        )}
      </div>
      {error && owes && <InlineError>{error}</InlineError>}
    </li>
  );
};

export { AppointmentRow };
