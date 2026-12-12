'use client';

import type { CalendarEventDto } from '@app/shared';
import { useState } from 'react';
import { useAgendaActions } from '@/components/agenda/AgendaProvider';
import { Checkbox } from '@/components/ui/Checkbox';
import { InlineError } from '@/components/ui/InlineError';
import { useToast } from '@/components/ui/ToastProvider';
import { calendarApi } from '@/lib/api/calendar';
import { ApiError, toErrorMessage } from '@/lib/api/client';
import { zonedParts } from '@/lib/dates/zonedTime';
import { messages } from '@/lib/messages/es-MX';
import { useSavedEvent } from './useSavedEvent';

const text = messages.agenda.task;

const HomeTask = ({ event: listed }: { event: CalendarEventDto }) => {
  const notify = useToast();
  const { changed } = useAgendaActions();
  const [event, save] = useSavedEvent(listed);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const done = event.status === 'done';

  const toggle = async () => {
    setError('');
    setBusy(true);
    try {
      save(await calendarApi.setStatus(event.id, done ? 'open' : 'done'));
      notify(done ? text.reopened : text.done);
      changed();
    } catch (failure) {
      setError(toErrorMessage(failure));
      if (failure instanceof ApiError && failure.status === 409) changed();
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="py-1.5">
      <Checkbox checked={done} disabled={busy} onChange={toggle}>
        <span className="flex items-baseline justify-between gap-3">
          <span className={done ? 'text-muted line-through' : ''}>{event.title}</span>
          <span className="shrink-0 text-[0.8125rem] text-muted">
            {event.allDay ? messages.agenda.allDay : zonedParts(event.startAt).time}
          </span>
        </span>
      </Checkbox>
      {error && <InlineError>{error}</InlineError>}
    </li>
  );
};

export { HomeTask };
