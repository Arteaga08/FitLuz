'use client';

import { LoadError } from '@/components/patients/LoadError';
import { HistoryView } from '@/components/portal/records/HistoryPage';
import { PageSkeleton } from '@/components/shell/PageSkeleton';
import { meApi } from '@/lib/api/me';
import { useResource } from '@/lib/api/useResource';
import { addDays } from '@/lib/dates/calendar';
import { weekStart } from '@/lib/log/ownerWeek';
import type { OwnerRoutineDto } from '@app/shared';
import { OwnerWeek } from './OwnerWeek';

/** What the API lets her see of her log in the app: the last thirty days, today included. */
const VISIBLE_DAYS = 30;

type OwnerRecordsProps = { view: 'week' | 'history'; routines: OwnerRoutineDto[]; today: string };

// Semana and Historial of the owner: the same screens as the patient's, fed by her own logs.
const OwnerRecords = ({ view, routines, today }: OwnerRecordsProps) => {
  const first = addDays(today, -(VISIBLE_DAYS - 1));
  // From the Monday of that first week, so the week she can go back to shows all its days.
  const logs = useResource(`me-logs-${today}`, () => meApi.workoutLogs(weekStart(first), today));

  if (logs.error) return <LoadError message={logs.error} onRetry={logs.retry} />;
  if (logs.data === undefined) return <PageSkeleton />;
  // A log nobody ticked (made by adding an exercise and leaving) is not a training.
  const trained = logs.data.filter((log) => log.startedAt !== null);
  return view === 'week' ? (
    <OwnerWeek routines={routines} today={today} first={first} logs={trained} />
  ) : (
    <HistoryView logs={trained.filter((log) => log.date >= first)} first={first} today={today} Title="h2" />
  );
};

export { OwnerRecords };
