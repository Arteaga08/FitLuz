'use client';

import { LoadError } from '@/components/patients/LoadError';
import { PageSkeleton } from '@/components/shell/PageSkeleton';
import { SignOutButton } from '@/components/shell/SignOutButton';
import { portalApi } from '@/lib/api/portal';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { AppointmentCard } from './AppointmentCard';
import { MeasurementsCard } from './MeasurementsCard';
import { TrainingCard } from './TrainingCard';

const text = messages.summary;

const SummaryPage = () => {
  const summary = useResource('portal-summary', () => portalApi.summary());

  if (summary.error) return <LoadError message={summary.error} onRetry={summary.retry} />;
  if (summary.data === undefined) return <PageSkeleton />;
  const { firstName, goal, nextAppointment, lastAppointment, measurements, training } = summary.data;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{text.greeting(firstName)}</h1>
        {goal && <p className="mt-1 text-muted">{text.goal(goal)}</p>}
      </div>
      <AppointmentCard title={text.next} appointment={nextAppointment} empty={text.noNext} showStatus />
      <AppointmentCard title={text.last} appointment={lastAppointment} empty={text.noLast} showStatus={false} />
      <MeasurementsCard measurements={measurements} />
      <TrainingCard training={training} />
      <SignOutButton logoutPath="/portal/logout" destination="/mi-libreta/entrar" />
    </div>
  );
};

export { SummaryPage };
