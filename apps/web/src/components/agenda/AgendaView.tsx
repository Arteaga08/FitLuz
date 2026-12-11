'use client';

import { usePatientActions } from '@/components/patients/PatientsProvider';
import { LoadError } from '@/components/patients/LoadError';
import { Skeleton } from '@/components/ui/Skeleton';
import { agendaRange, agendaTitle, shiftDay } from '@/lib/agenda/range';
import { calendarApi } from '@/lib/api/calendar';
import { useResource } from '@/lib/api/useResource';
import { useToday } from '@/lib/dates/useToday';
import { zonedParts } from '@/lib/dates/zonedTime';
import { messages } from '@/lib/messages/es-MX';
import { useAgendaActions } from './AgendaProvider';
import { AgendaToolbar } from './AgendaToolbar';
import { MonthGrid } from './MonthGrid';
import { TimeGrid } from './TimeGrid';
import { useAgendaParams } from './useAgendaParams';

const text = messages.agenda;

const zonedDay = (date: Date) => zonedParts(date).day;

const AgendaBoard = ({ today }: { today: string }) => {
  const { view, day, views, go } = useAgendaParams(today);
  const { revision } = usePatientActions();
  const { newAppointment, openEvent, revision: agendaRevision } = useAgendaActions();
  const { from, to, days } = agendaRange(view, day);
  // A saved event, or a patient renamed or deleted, changes what is shown.
  const events = useResource(`agenda:${from}:${to}`, () => calendarApi.events(from, to), `${revision}:${agendaRevision}`);
  const labels = useResource('calendar-labels', calendarApi.labels);

  const error = events.error ?? labels.error;
  const ready = events.data && labels.data;
  const byId = new Map((labels.data ?? []).map((label) => [label.id, label]));
  const month = day.slice(0, 7);
  // The faded days of the neighbouring months do not count.
  const isFree = !events.data?.some((event) => (view === 'mes' ? event.date.startsWith(month) : true));
  const retry = () => {
    events.retry();
    labels.retry();
  };

  return (
    <div className="flex flex-col gap-4">
      <AgendaToolbar
        title={agendaTitle(view, day)}
        view={view}
        views={views}
        onToday={() => go({ dia: null })}
        onStep={(step) => go({ dia: shiftDay(view, day, step) })}
        onView={(next) => go({ vista: next })}
      />
      {error && <LoadError message={error} onRetry={retry} />}
      {!ready ? (
        !error && (
          <div aria-busy="true" aria-label={text.loading} className="flex flex-col gap-2">
            {[1, 2, 3, 4].map((row) => (
              <Skeleton key={row} className="h-[88px]" />
            ))}
          </div>
        )
      ) : (
        <>
          {isFree && <p className="text-muted">{text.empty[view]}</p>}
          {view === 'mes' ? (
            <MonthGrid
              days={days}
              month={month}
              today={today}
              events={events.data!}
              labels={byId}
              onOpenDay={(next) => go({ vista: 'dia', dia: next })}
              onOpenEvent={openEvent}
            />
          ) : (
            <TimeGrid
              days={days}
              today={today}
              events={events.data!}
              labels={byId}
              onSlot={(day, time) => newAppointment({ day, time })}
              onOpenEvent={openEvent}
            />
          )}
        </>
      )}
    </div>
  );
};

// "Today" is only known in the browser: the server renders nothing of the calendar.
const AgendaView = () => {
  const today = useToday(zonedDay);
  return today ? <AgendaBoard today={today} /> : <Skeleton className="h-[420px]" />;
};

export { AgendaView };
