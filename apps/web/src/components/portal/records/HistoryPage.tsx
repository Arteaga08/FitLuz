'use client';

import { useState } from 'react';
import { LoadError } from '@/components/patients/LoadError';
import { PageSkeleton } from '@/components/shell/PageSkeleton';
import { Button } from '@/components/ui/Button';
import { SessionRecord, type RecordLog } from '@/components/workout/SessionRecord';
import { formatCalendarDay, formatCalendarDayMonth, formatCalendarWeekday } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { groupByDay } from '@/lib/workout/logDays';
import { DayChooser } from './DayChooser';
import { useRecentLogs } from './useRecentLogs';

const text = messages.records;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

// The log of either of them: the patient's and the owner's read the same.
const HistoryView = <T extends RecordLog & { date: string }>({ logs, first, today, Title = 'h1' }: { logs: T[]; first: string; today: string; Title?: 'h1' | 'h2' }) => {
  const [chosen, setChosen] = useState<string | null>(null);
  const days = groupByDay(logs).filter((day) => chosen === null || day.date === chosen);
  const trained = new Set(logs.map((log) => log.date));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Title className="font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{text.historyTitle}</Title>
        <p className="mt-1 text-muted">
          {chosen ? formatCalendarDay(chosen) : text.range(formatCalendarDayMonth(first), formatCalendarDay(today))}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <DayChooser min={first} max={today} initial={chosen ?? today} marked={(iso) => trained.has(iso)} onChoose={setChosen} />
        {chosen && (
          <Button variant="ghost" onClick={() => setChosen(null)}>
            {text.allDays}
          </Button>
        )}
      </div>

      {days.length === 0 && <p className="text-muted">{logs.length === 0 ? text.noneYet : text.noneThatDay}</p>}

      {days.map((day, dayIndex) => (
        <section key={day.date} aria-labelledby={`history-${day.date}`} className="flex flex-col gap-2">
          <h2 id={`history-${day.date}`} className="font-semibold">
            {capitalize(formatCalendarWeekday(day.date))}
          </h2>
          {day.logs.map((log, index) => (
            <SessionRecord key={log.id} log={log} defaultOpen={dayIndex === 0 && index === 0} />
          ))}
        </section>
      ))}
    </div>
  );
};

const HistoryPage = () => {
  const { logs, today, first } = useRecentLogs();

  if (logs.error) return <LoadError message={logs.error} onRetry={logs.retry} />;
  if (logs.data === undefined) return <PageSkeleton />;
  return <HistoryView logs={logs.data} first={first} today={today} />;
};

export { HistoryPage, HistoryView };
