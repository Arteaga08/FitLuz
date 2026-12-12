'use client';

import type { OverviewDto } from '@app/shared';
import { useAgendaActions } from '@/components/agenda/AgendaProvider';
import { LoadError } from '@/components/patients/LoadError';
import { usePatientActions } from '@/components/patients/PatientsProvider';
import { openRecord, useFileParams } from '@/components/patients/useFileParams';
import { Chip } from '@/components/ui/Chip';
import { Skeleton } from '@/components/ui/Skeleton';
import { calendarApi } from '@/lib/api/calendar';
import { overviewApi } from '@/lib/api/overview';
import { useResource } from '@/lib/api/useResource';
import { formatCalendarDayMonth, formatDayMonth } from '@/lib/dates/format';
import { daysLeft } from '@/lib/home/homeSections';
import { messages } from '@/lib/messages/es-MX';
import { formatMoney } from '@/lib/patients/format';
import { HomeAppointment } from './HomeAppointment';
import { HomePanel } from './HomePanel';
import { HomeRow } from './HomeRow';
import { HomeTask } from './HomeTask';

const text = messages.home;

const Renewals = ({ plans, today }: { plans: OverviewDto['plansToRenew']; today: string }) => (
  <HomePanel title={text.renewals.title} empty={plans.length === 0 && text.renewals.empty}>
    {plans.map((plan) => (
      <HomeRow
        key={plan.planId}
        title={plan.patientName}
        detail={(plan.isExpired ? text.renewals.ended : text.renewals.ends)(formatCalendarDayMonth(plan.endDate))}
        aside={
          plan.isExpired ? (
            <Chip tone="bad">{text.renewals.expired}</Chip>
          ) : (
            <Chip tone="warn">{text.renewals.left(daysLeft(plan.endDate, today))}</Chip>
          )
        }
        onClick={() => openRecord(plan.patientId, 'planes')}
      />
    ))}
  </HomePanel>
);

const Unpaid = ({ charges }: { charges: OverviewDto['pendingCharges'] }) => (
  <HomePanel title={text.unpaid.title} aside={<span className="font-semibold">{formatMoney(charges.totalCents)}</span>}>
    {charges.items.map((charge) => (
      <HomeRow
        key={charge.eventId}
        title={charge.patientName}
        detail={text.unpaid.visit(formatDayMonth(charge.startAt))}
        aside={<span className="font-semibold">{formatMoney(charge.feeCents)}</span>}
        onClick={() => openRecord(charge.patientId, 'citas')}
      />
    ))}
  </HomePanel>
);

const HomeView = () => {
  const { revision } = usePatientActions();
  const { revision: agendaRevision } = useAgendaActions();
  const { patientId } = useFileParams();
  // A plan is changed inside the record, so closing it reads the day again too.
  const overview = useResource('overview', overviewApi.get, `${revision}:${agendaRevision}:${patientId ?? ''}`);
  const labels = useResource('calendar-labels', calendarApi.labels);
  const { data, error } = overview;

  const retry = () => {
    overview.retry();
    labels.retry();
  };
  const failure = error ?? labels.error;

  if (!data || !labels.data) {
    return failure ? (
      <LoadError message={failure} onRetry={retry} />
    ) : (
      <div aria-busy="true" aria-label={text.loading} className="grid gap-4 min-[861px]:grid-cols-[1.55fr_1fr]">
        <Skeleton className="h-[320px]" />
        <Skeleton className="h-[220px]" />
      </div>
    );
  }

  const byId = new Map(labels.data.map((label) => [label.id, label]));
  const { appointments, tasks, plansToRenew, pendingCharges, date } = data;

  return (
    <div className="flex flex-col gap-4">
      {failure && <LoadError message={failure} onRetry={retry} />}
      <div className="grid items-start gap-4 min-[861px]:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <HomePanel
          title={text.appointments.title}
          aside={
            appointments.length > 0 && (
              <span className="text-[0.8125rem] text-muted">{text.appointments.count(appointments.length)}</span>
            )
          }
          empty={appointments.length === 0 && text.appointments.empty}
        >
          {appointments.map((event) => (
            <HomeAppointment key={event.id} event={event} labels={byId} />
          ))}
        </HomePanel>
        <div className="flex min-w-0 flex-col gap-4">
          <HomePanel title={text.tasks.title} empty={tasks.length === 0 && text.tasks.empty}>
            {tasks.map((event) => (
              <HomeTask key={event.id} event={event} />
            ))}
          </HomePanel>
          <Renewals plans={plansToRenew} today={date} />
          {pendingCharges.count > 0 && <Unpaid charges={pendingCharges} />}
        </div>
      </div>
    </div>
  );
};

export { HomeView };
