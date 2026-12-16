'use client';

import type { CalendarEventDto, EventStatus } from '@app/shared';
import { CheckIcon } from '@/components/icons/glyphs/CheckIcon';
import { FolderUserIcon } from '@/components/icons/glyphs/FolderUserIcon';
import { WhatsappLogoIcon } from '@/components/icons/glyphs/WhatsappLogoIcon';
import { useState } from 'react';
import { useAgendaActions } from '@/components/agenda/AgendaProvider';
import { StatusChip } from '@/components/agenda/EventChips';
import { eventName, tagStyle, type Labels } from '@/components/agenda/eventLook';
import { PaidPromptDialog } from '@/components/agenda/PaidPromptDialog';
import { useWhatsappReminder } from '@/components/agenda/useWhatsappReminder';
import { openRecord } from '@/components/patients/useFileParams';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { useToast } from '@/components/ui/ToastProvider';
import { asksPayment } from '@/lib/agenda/appointmentActions';
import { calendarApi } from '@/lib/api/calendar';
import { ApiError, toErrorMessage } from '@/lib/api/client';
import { zonedParts } from '@/lib/dates/zonedTime';
import { homeActions } from '@/lib/home/homeSections';
import { messages } from '@/lib/messages/es-MX';
import { useSavedEvent } from './useSavedEvent';

const text = messages.agenda.appointment;

const HomeAppointment = ({ event: listed, labels }: { event: CalendarEventDto; labels: Labels }) => {
  const notify = useToast();
  const { openEvent, changed } = useAgendaActions();
  const [event, save] = useSavedEvent(listed);
  const whatsapp = useWhatsappReminder(event.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);

  const label = labels.get(event.labelId);
  const actions = homeActions(event, new Date());

  const apply = (updated: CalendarEventDto) => {
    save(updated);
    changed();
  };

  const setStatus = async (status: EventStatus, done: string) => {
    setError('');
    setBusy(true);
    try {
      const updated = await calendarApi.setStatus(event.id, status);
      notify(done);
      apply(updated);
    } catch (failure) {
      setError(toErrorMessage(failure));
      // It had already changed somewhere else: what is on screen is old.
      if (failure instanceof ApiError && failure.status === 409) changed();
    } finally {
      setBusy(false);
    }
  };

  const attend = () => (asksPayment(event) ? setAsking(true) : setStatus('attended', text.markedAttended));

  return (
    <li className="py-2">
      <button
        type="button"
        onClick={() => openEvent(event)}
        className="flex min-h-11 w-full flex-wrap items-center gap-x-3.5 gap-y-1.5 rounded-control py-1.5 text-left hover:bg-raised"
      >
        <span className="w-[52px] shrink-0 font-bold">{zonedParts(event.startAt).time}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{eventName(event)}</span>
          {label && (
            <span className="flex items-center gap-1.5 text-[0.8125rem] text-muted">
              <span aria-hidden="true" style={tagStyle(event, labels)} className="size-2.5 shrink-0 rounded-full bg-(--tag)" />
              {label.name}
            </span>
          )}
        </span>
        <StatusChip status={event.status} />
      </button>

      {/* Lined up with the name, past the time. */}
      <div className="flex flex-wrap gap-1.5 pt-1.5 sm:pl-[66px]">
        {actions.main === 'confirm' && (
          <Button loading={busy} loadingText={text.saving} onClick={() => setStatus('confirmed', text.confirmed)}>
            <CheckIcon weight="bold" size={18} aria-hidden="true" />
            {text.confirm}
          </Button>
        )}
        {actions.main === 'attended' && (
          <Button variant="secondary" loading={busy} loadingText={text.saving} onClick={attend}>
            <CheckIcon weight="bold" size={18} aria-hidden="true" />
            {text.attended}
          </Button>
        )}
        {actions.whatsapp && (
          <Button variant="ghost" className="max-sm:!px-3" loading={whatsapp.opening} onClick={whatsapp.open}>
            {!whatsapp.opening && <WhatsappLogoIcon weight="bold" size={18} aria-hidden="true" />}
            {text.whatsapp}
          </Button>
        )}
        {event.patientId && (
          <Button variant="ghost" className="max-sm:!px-3" onClick={() => openRecord(event.patientId!, 'seguimiento')}>
            <FolderUserIcon weight="bold" size={18} aria-hidden="true" />
            {messages.home.record}
          </Button>
        )}
      </div>
      {error && <InlineError>{error}</InlineError>}
      {whatsapp.error && <InlineError>{whatsapp.error}</InlineError>}

      {asking && <PaidPromptDialog event={event} onChanged={apply} onClose={() => setAsking(false)} />}
    </li>
  );
};

export { HomeAppointment };
