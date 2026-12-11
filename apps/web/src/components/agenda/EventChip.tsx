import type { CalendarEventDto } from '@app/shared';
import { zonedParts } from '@/lib/dates/zonedTime';
import { messages } from '@/lib/messages/es-MX';
import { eventName, looks, tagStyle, type Labels } from './eventLook';

const text = messages.agenda;

type EventChipProps = {
  event: CalendarEventDto;
  labels: Labels;
  /** Appointments get their own detail later: only tasks open for now. */
  onOpen?: (event: CalendarEventDto) => void;
  /** One line, for the month. */
  compact?: boolean;
};

const EventChip = ({ event, labels, onOpen, compact = false }: EventChipProps) => {
  const { icon: StatusIcon, className } = looks[event.status];
  const struck = event.status === 'done' ? 'line-through' : '';
  const time = event.allDay ? '' : zonedParts(event.startAt).time;
  const status = text.status[event.status];
  const label = labels.get(event.labelId)?.name;

  const name = (
    <span className="flex items-center gap-1.5 font-semibold">
      <StatusIcon weight="bold" size={14} aria-hidden="true" className="shrink-0" />
      <span className={`truncate ${struck}`}>{eventName(event)}</span>
    </span>
  );

  const opens = onOpen && event.kind === 'task';
  const Box = opens ? 'button' : 'div';

  return (
    <Box
      {...(opens ? { type: 'button' as const, onClick: () => onOpen(event) } : {})}
      style={tagStyle(event, labels)}
      title={compact ? `${eventName(event)}, ${time || text.allDay.toLowerCase()}, ${status}` : undefined}
      className={`block w-full min-w-0 overflow-hidden text-left rounded-[10px] border-[1.5px] px-[7px] text-xs leading-[1.3] ${compact ? 'py-1' : 'py-[5px]'} ${className}`}
    >
      {name}
      {compact ? (
        <span className="sr-only">{`${time || text.allDay}, ${status}`}</span>
      ) : (
        <>
          {/* The row already says the time: only when it starts in between. */}
          <span className="block">{[/:(00|30)$/.test(time) ? '' : time, label].filter(Boolean).join(' · ')}</span>
          <span className="block">{status}</span>
        </>
      )}
    </Box>
  );
};

export { EventChip };
