'use client';

import type { PortalWeekDto, WorkoutLogDto } from '@app/shared';
import { CaretLeftIcon, CaretRightIcon, CheckCircleIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { LoadError } from '@/components/patients/LoadError';
import { PageSkeleton } from '@/components/shell/PageSkeleton';
import { Button } from '@/components/ui/Button';
import { portalApi } from '@/lib/api/portal';
import { useResource } from '@/lib/api/useResource';
import { formatCalendarDay, formatCalendarDayMonth, formatCalendarWeekday } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { logsOn } from '@/lib/workout/logDays';
import { planRange, weekOfDay } from '@/lib/workout/planWeek';
import { DayChooser } from './DayChooser';
import { NoPlan } from './NoPlan';
import { useRecentLogs } from './useRecentLogs';

const text = messages.records;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const arrow = 'grid size-11 shrink-0 place-items-center rounded-control border-[1.5px] border-border bg-surface hover:enabled:bg-raised disabled:opacity-45';

type WeekViewProps = {
  data: PortalWeekDto;
  logs: WorkoutLogDto[];
  onGo: (weekNumber: number | undefined) => void;
};

const WeekView = ({ data, logs, onGo }: WeekViewProps) => {
  const { week, weekCount, today } = data;
  const { first, last } = planRange(data);
  const isCurrent = today >= week.startDate && today <= week.endDate;
  const trained = new Set(logs.map((log) => log.date));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{text.weekTitle}</h1>
        <p className="mt-1 font-semibold">{text.weekOf(week.weekNumber, weekCount)}</p>
        <p className="text-muted">{text.range(formatCalendarDayMonth(week.startDate), formatCalendarDay(week.endDate))}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label={text.previousWeek} disabled={week.weekNumber <= 1} onClick={() => onGo(week.weekNumber - 1)} className={arrow}>
          <CaretLeftIcon weight="bold" size={16} aria-hidden="true" />
        </button>
        <button type="button" aria-label={text.nextWeek} disabled={week.weekNumber >= weekCount} onClick={() => onGo(week.weekNumber + 1)} className={arrow}>
          <CaretRightIcon weight="bold" size={16} aria-hidden="true" />
        </button>
        <DayChooser
          min={first}
          max={last}
          initial={today >= first && today <= last ? today : first}
          marked={(iso) => trained.has(iso)}
          onChoose={(iso) => onGo(weekOfDay(iso, data) ?? undefined)}
        />
        {!isCurrent && (
          <Button variant="ghost" onClick={() => onGo(undefined)}>
            {text.thisWeek}
          </Button>
        )}
      </div>

      <ul className="flex flex-col gap-2">
        {week.days.map((day) => {
          const done = logsOn(logs, day.date);
          return (
            <li key={day.date} className="flex flex-col gap-1 rounded-panel bg-surface p-[18px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{capitalize(formatCalendarWeekday(day.date))}</span>
                {day.date === today && <span className="rounded-full bg-raised px-3 py-1 text-[0.8125rem] font-semibold text-brand-strong">{text.today}</span>}
              </div>
              <span className="text-[0.8125rem] text-muted">{day.session?.title ?? text.rest}</span>
              {done.map((log) => (
                <p key={log.id} className="inline-flex items-center gap-2 text-[0.8125rem] font-semibold text-success">
                  <CheckCircleIcon weight="bold" size={16} aria-hidden="true" />
                  {text.done(log.sessionTitle)}
                </p>
              ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

const WeekPage = () => {
  // Undefined is the week of today; a number is a week of the plan she moved to.
  const [weekNumber, setWeekNumber] = useState<number | undefined>(undefined);
  const week = useResource(`portal-week-${weekNumber ?? 'now'}`, () => portalApi.week(weekNumber));
  const { logs } = useRecentLogs();

  if (week.error) return <LoadError message={week.error} onRetry={week.retry} />;
  if (logs.error) return <LoadError message={logs.error} onRetry={logs.retry} />;
  if (week.data === undefined || logs.data === undefined) return <PageSkeleton />;
  if (week.data === null) return <NoPlan title={text.weekTitle} />;
  return <WeekView data={week.data} logs={logs.data} onGo={setWeekNumber} />;
};

export { WeekPage };
