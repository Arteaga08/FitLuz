'use client';

import type { OwnerRoutineDto, OwnerWorkoutLogDto } from '@app/shared';
import { CheckCircleIcon } from '@/components/icons/glyphs/CheckCircleIcon';
import { useState } from 'react';
import { DayChooser } from '@/components/portal/records/DayChooser';
import { WeekArrow } from '@/components/portal/records/WeekArrow';
import { Button } from '@/components/ui/Button';
import { addDays } from '@/lib/dates/calendar';
import { formatCalendarDay, formatCalendarDayMonth, formatCalendarWeekday } from '@/lib/dates/format';
import { routinesOn, weekDays, weekStart } from '@/lib/log/ownerWeek';
import { messages } from '@/lib/messages/es-MX';
import { logsOn } from '@/lib/workout/logDays';

const text = messages.records;
const own = messages.ownerLog;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

type OwnerWeekProps = {
  routines: OwnerRoutineDto[];
  today: string;
  /** The days she can still see logged (the API lets her read the last thirty). */
  first: string;
  logs: OwnerWorkoutLogDto[];
};

// Her week, Monday to Sunday: each day shows the routines she planned for it and what she did. Read only.
const OwnerWeek = ({ routines, today, first, logs }: OwnerWeekProps) => {
  const [anchor, setAnchor] = useState(today);
  const days = weekDays(anchor);
  const start = days[0] as string;
  const end = days[6] as string;
  // From the week of the oldest day she can see to the week after this one.
  const earliest = weekStart(first);
  const latest = addDays(weekStart(today), 13);
  const isCurrent = today >= start && today <= end;
  const trained = new Set(logs.map((log) => log.date));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{text.weekTitle}</h2>
        <p className="mt-1 text-muted">{own.weekRange(formatCalendarDayMonth(start), formatCalendarDay(end))}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <WeekArrow direction="previous" label={text.previousWeek} disabled={start <= earliest} onClick={() => setAnchor(addDays(start, -7))} />
        <WeekArrow direction="next" label={text.nextWeek} disabled={end >= latest} onClick={() => setAnchor(addDays(start, 7))} />
        <DayChooser min={earliest} max={latest} initial={anchor} marked={(iso) => trained.has(iso)} onChoose={setAnchor} />
        {!isCurrent && (
          <Button variant="ghost" onClick={() => setAnchor(today)}>
            {text.thisWeek}
          </Button>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {days.map((date) => {
          const planned = routinesOn(routines, date);
          return (
            <li key={date} className="flex flex-col gap-1 rounded-panel bg-surface p-[18px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{capitalize(formatCalendarWeekday(date))}</span>
                {date === today && <span className="rounded-full bg-raised px-3 py-1 text-[0.8125rem] font-semibold text-brand-strong">{text.today}</span>}
              </div>
              <span className="text-[0.8125rem] text-muted">{planned.length === 0 ? own.rest : planned.map((routine) => routine.name).join(' · ')}</span>
              {logsOn(logs, date).map((log) => (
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

export { OwnerWeek };
