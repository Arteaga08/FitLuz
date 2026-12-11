import type { CalendarEventDto } from '@app/shared';
import { Fragment } from 'react';
import { gridLayout } from '@/lib/agenda/layout';
import { parts, weekday } from '@/lib/dates/calendar';
import { messages } from '@/lib/messages/es-MX';
import { EventChip } from './EventChip';
import type { Labels } from './eventLook';

const text = messages.agenda;

type TimeGridProps = {
  /** Seven for the week, one for the day. */
  days: string[];
  today: string;
  events: CalendarEventDto[];
  labels: Labels;
};

const dayName = (day: string) => `${messages.ui.weekdayNames[weekday(day)]!.slice(0, 3)} ${parts(day).day}`;

const cell = 'flex min-w-0 flex-col gap-[3px] border-t border-l border-border p-[3px]';
const hourLabel = 'border-t border-border px-2 py-1 text-muted';

const TimeGrid = ({ days, today, events, labels }: TimeGridProps) => {
  const grid = gridLayout(events, days);
  const chips = (list: CalendarEventDto[]) => list.map((event) => <EventChip key={event.id} event={event} labels={labels} />);

  return (
    <div
      className="grid overflow-hidden rounded-panel bg-surface"
      style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }}
    >
      <div className="bg-raised" />
      {days.map((day) => (
        <h3
          key={day}
          aria-current={day === today ? 'date' : undefined}
          className="bg-raised px-1 py-2.5 text-center text-sm font-semibold aria-[current=date]:bg-brand-soft"
        >
          {day === today ? `${dayName(day)} · ${text.todayMark}` : dayName(day)}
        </h3>
      ))}

      <div className={`${hourLabel} text-xs`}>{text.allDay}</div>
      {days.map((day) => (
        <div key={day} data-slot={`${day} todo`} className={cell}>
          {chips(grid.allDay(day))}
        </div>
      ))}

      {grid.hours.map((hour) => {
        const label = `${String(hour).padStart(2, '0')}:00`;
        return (
          <Fragment key={hour}>
            <div className={`${hourLabel} min-h-[62px] text-[0.8125rem]`}>{label}</div>
            {days.map((day) => (
              <div key={day} data-slot={`${day} ${label}`} className={cell}>
                {chips(grid.at(day, hour))}
              </div>
            ))}
          </Fragment>
        );
      })}
    </div>
  );
};

export { TimeGrid };
