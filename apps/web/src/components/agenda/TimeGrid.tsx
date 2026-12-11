import type { CalendarEventDto } from '@app/shared';
import { Fragment } from 'react';
import { gridLayout } from '@/lib/agenda/layout';
import { parts, weekday } from '@/lib/dates/calendar';
import { formatCalendarDayMonth } from '@/lib/dates/format';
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
  onSlot: (day: string, time: string) => void;
  onOpenEvent: (event: CalendarEventDto) => void;
};

const dayName = (day: string) => `${messages.ui.weekdayNames[weekday(day)]!.slice(0, 3)} ${parts(day).day}`;

const cell = 'flex min-w-0 flex-col gap-[3px] border-t border-l border-border p-[3px]';
const hourLabel = 'border-t border-border px-2 py-1 text-muted';

const TimeGrid = ({ days, today, events, labels, onSlot, onOpenEvent }: TimeGridProps) => {
  const grid = gridLayout(events, days);
  const chips = (list: CalendarEventDto[]) => list.map((event) => <EventChip key={event.id} event={event} labels={labels} onOpen={onOpenEvent} />);
  // An empty half hour is a shortcut to a new appointment; past days are read only.
  const slot = (day: string, time: string) => (
    <button
      type="button"
      disabled={day < today}
      onClick={() => onSlot(day, time)}
      aria-label={text.newSlot(formatCalendarDayMonth(day), time)}
      className="min-h-11 flex-1 rounded-[8px] hover:enabled:bg-raised"
    />
  );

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

      {grid.rows.map((time) => {
        // The half hours are quieter, so the hours still read at a glance.
        const half = time.endsWith(':30');
        return (
          <Fragment key={time}>
            <div className={`${hourLabel} min-h-[50px] ${half ? 'text-xs opacity-70' : 'text-[0.8125rem]'}`}>{time}</div>
            {days.map((day) => (
              <div key={day} data-slot={`${day} ${time}`} className={cell}>
                {grid.at(day, time).length > 0 ? chips(grid.at(day, time)) : slot(day, time)}
              </div>
            ))}
          </Fragment>
        );
      })}
    </div>
  );
};

export { TimeGrid };
