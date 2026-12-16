'use client';

import type { CalendarEventDto, CalendarLabelDto, PatientDetail } from '@app/shared';
import { CalendarBlankIcon } from '@/components/icons/glyphs/CalendarBlankIcon';
import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { useId } from 'react';
import { useAgendaActions } from '@/components/agenda/AgendaProvider';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { InlineError } from '@/components/ui/InlineError';
import { Skeleton } from '@/components/ui/Skeleton';
import { splitVisits } from '@/lib/agenda/patientVisits';
import { calendarApi } from '@/lib/api/calendar';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { LoadError } from '../../LoadError';
import { card, cardTitle } from '../tracking/styles';
import { AppointmentRow } from './AppointmentRow';
import { usePatientEvents } from './usePatientEvents';

const text = messages.agenda.visits;

type VisitListProps = { title: string; events: CalendarEventDto[]; labels: CalendarLabelDto[] };

const VisitList = ({ title, events, labels }: VisitListProps) => {
  const id = useId();
  return (
    <section aria-labelledby={id} className={card}>
      <h3 id={id} className={cardTitle}>
        {title}
      </h3>
      <ul className="divide-y divide-border">
        {events.map((event) => (
          <AppointmentRow key={event.id} event={event} label={labels.find((label) => label.id === event.labelId)?.name} />
        ))}
      </ul>
    </section>
  );
};

const AppointmentsTab = ({ patient }: { patient: PatientDetail }) => {
  const { newAppointment } = useAgendaActions();
  const { events, error, moreError, retry, hasMore, loadingMore, more } = usePatientEvents(patient.id);
  const labels = useResource('calendar-labels', calendarApi.labels);

  if (!events) {
    return error ? (
      <LoadError message={error} onRetry={retry} />
    ) : (
      <div aria-busy="true" aria-label={text.loading} className="flex flex-col gap-3">
        <Skeleton className="h-11" />
        <Skeleton className="h-24" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  const { upcoming, past } = splitVisits(events, new Date());
  const empty = upcoming.length === 0 && past.length === 0 && !hasMore;
  // The agenda only schedules active patients.
  const create =
    patient.status === 'active'
      ? () => newAppointment({ patient: { id: patient.id, name: `${patient.firstName} ${patient.lastName}` } })
      : undefined;

  return (
    <div className="flex flex-col gap-3">
      {error && <LoadError message={error} onRetry={retry} />}
      {empty ? (
        <EmptyState
          icon={CalendarBlankIcon}
          text={create ? text.empty : text.emptyInactive}
          action={create && { label: messages.common.createFirst, onClick: create }}
        />
      ) : (
        <>
          {create && (
            <Button className="self-start" onClick={create}>
              <PlusIcon weight="bold" size={18} aria-hidden="true" />
              {text.new}
            </Button>
          )}
          {upcoming.length > 0 && <VisitList title={text.upcoming} events={upcoming} labels={labels.data ?? []} />}
          {past.length > 0 && <VisitList title={text.past} events={past} labels={labels.data ?? []} />}
          {hasMore && (
            <div className="flex flex-col items-center gap-2">
              <Button variant="secondary" loading={loadingMore} loadingText={text.loadingMore} onClick={more}>
                {text.more}
              </Button>
              {moreError && <InlineError>{moreError}</InlineError>}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export { AppointmentsTab };
