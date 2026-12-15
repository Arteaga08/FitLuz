'use client';

import type { WorkoutLogDto } from '@app/shared';
import { Skeleton } from '@/components/ui/Skeleton';
import { patientsApi } from '@/lib/api/patients';
import { useResource } from '@/lib/api/useResource';
import { formatCalendarWeekday } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { groupByDay } from '@/lib/workout/logDays';
import { LoadError } from '../../LoadError';
import { FileSession } from './FileSession';

const text = messages.fileLog;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

// What the patient logged in the last 30 days, under her access, with the comments of the nutritionist.
const FileLog = ({ patientId }: { patientId: string }) => {
  const logs = useResource(`file-log-${patientId}`, () => patientsApi.workoutLogs(patientId));

  if (logs.error && !logs.data) return <LoadError message={logs.error} onRetry={logs.retry} />;
  if (!logs.data) {
    return (
      <div aria-busy="true" aria-label={text.loading}>
        <Skeleton className="h-24" />
      </div>
    );
  }

  const replace = (log: WorkoutLogDto) => logs.setData((logs.data ?? []).map((item) => (item.id === log.id ? log : item)));
  const days = groupByDay(logs.data);

  return (
    <section aria-labelledby="file-log-title" className="flex flex-col gap-3">
      <div>
        <h2 id="file-log-title" className="font-display text-xl font-semibold">
          {text.title}
        </h2>
        <p className="text-[0.8125rem] text-muted">{text.range}</p>
      </div>
      {days.length === 0 && <p className="text-muted">{text.none}</p>}
      {days.map((day, dayIndex) => (
        <div key={day.date} className="flex flex-col gap-2">
          <h3 className="font-semibold">{capitalize(formatCalendarWeekday(day.date))}</h3>
          {day.logs.map((log, index) => (
            <FileSession
              key={log.id}
              patientId={patientId}
              log={log}
              defaultOpen={dayIndex === 0 && index === 0}
              onChange={replace}
              onStale={logs.retry}
            />
          ))}
        </div>
      ))}
    </section>
  );
};

export { FileLog };
