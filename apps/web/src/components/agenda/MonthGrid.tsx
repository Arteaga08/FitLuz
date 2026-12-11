import type { CalendarEventDto } from '@app/shared';
import { monthCell } from '@/lib/agenda/layout';
import { parts } from '@/lib/dates/calendar';
import { formatCalendarDayMonth } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { EventChip } from './EventChip';
import type { Labels } from './eventLook';

const text = messages.agenda;

type MonthGridProps = {
  days: string[];
  /** YYYY-MM of the month on screen; the other days are faded. */
  month: string;
  today: string;
  events: CalendarEventDto[];
  labels: Labels;
  onOpenDay: (day: string) => void;
  onOpenEvent: (event: CalendarEventDto) => void;
};

// On a phone there is no room for names: the day shows how many there are.
const MonthGrid = ({ days, month, today, events, labels, onOpenDay, onOpenEvent }: MonthGridProps) => (
  <div className="grid grid-cols-7 overflow-hidden rounded-panel bg-surface">
    {messages.ui.weekdayNames.map((name) => (
      <div key={name} aria-hidden="true" className="bg-raised py-2.5 text-center text-sm font-semibold">
        {name.slice(0, 3)}
      </div>
    ))}
    {days.map((day) => {
      const { visible, total, more } = monthCell(events, day);
      const isToday = day === today;
      const outside = !day.startsWith(month);
      return (
        <div
          key={day}
          className={`flex min-h-14 min-w-0 flex-col gap-[3px] border-t border-l border-border p-[3px] [&:nth-child(7n+1)]:border-l-0 min-[761px]:min-h-[104px] ${isToday ? 'bg-brand-soft' : ''} ${outside ? 'text-muted opacity-55' : ''}`}
        >
          <button
            type="button"
            onClick={() => onOpenDay(day)}
            aria-label={text.openDay(formatCalendarDayMonth(day), total)}
            aria-current={isToday ? 'date' : undefined}
            className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-[8px] text-sm font-bold hover:bg-raised min-[761px]:min-h-7 min-[761px]:flex-row"
          >
            {parts(day).day}
            {isToday && <span className="max-[760px]:hidden">· {text.todayMark}</span>}
            {total > 0 && (
              <span className="min-w-5 rounded-full bg-raised text-xs min-[761px]:hidden">{total}</span>
            )}
          </button>
          <div className="flex flex-col gap-[3px] max-[760px]:hidden">
            {visible.map((event) => (
              <EventChip key={event.id} event={event} labels={labels} onOpen={onOpenEvent} compact />
            ))}
            {more > 0 && <span className="text-[0.8125rem] text-muted">{text.more(more)}</span>}
          </div>
        </div>
      );
    })}
  </div>
);

export { MonthGrid };
