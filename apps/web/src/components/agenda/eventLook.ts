import type { CalendarEventDto, CalendarLabelDto, EventStatus } from '@app/shared';
import { CheckCircleIcon } from '@/components/icons/glyphs/CheckCircleIcon';
import { CheckIcon } from '@/components/icons/glyphs/CheckIcon';
import { CheckSquareIcon } from '@/components/icons/glyphs/CheckSquareIcon';
import { ClockIcon } from '@/components/icons/glyphs/ClockIcon';
import { ProhibitIcon } from '@/components/icons/glyphs/ProhibitIcon';
import { SquareIcon } from '@/components/icons/glyphs/SquareIcon';
import { XCircleIcon } from '@/components/icons/glyphs/XCircleIcon';
import type { Icon } from '@/components/icons/IconBase';
import type { CSSProperties } from 'react';
import { agendaTitle } from '@/lib/agenda/range';
import { zonedParts } from '@/lib/dates/zonedTime';
import { messages } from '@/lib/messages/es-MX';

// The fill comes from the label's colour; the state is always said with an icon and a word.
const tinted = 'border-transparent bg-[color-mix(in_oklab,var(--tag)_22%,var(--surface))]';
const alert = 'border-error bg-error-soft';

const looks: Record<EventStatus, { icon: Icon; className: string }> = {
  pending_confirmation: { icon: ClockIcon, className: 'border-warning bg-[color-mix(in_oklab,var(--tag)_22%,var(--surface))]' },
  confirmed: { icon: CheckCircleIcon, className: tinted },
  attended: { icon: CheckIcon, className: tinted },
  no_show: { icon: XCircleIcon, className: alert },
  cancelled: { icon: ProhibitIcon, className: alert },
  open: { icon: SquareIcon, className: tinted },
  done: { icon: CheckSquareIcon, className: `${tinted} opacity-60` },
};

type Labels = ReadonlyMap<string, CalendarLabelDto>;

// The colour belongs to the label, never to the event.
const tagStyle = (event: CalendarEventDto, labels: Labels) =>
  ({ '--tag': labels.get(event.labelId)?.color ?? 'var(--border)' }) as CSSProperties;

const eventName = (event: CalendarEventDto) => (event.kind === 'task' ? event.title : (event.patientName ?? event.title));

/** "Martes 8 de diciembre, 11:30 a 12:30". */
const whenText = ({ date, allDay, startAt, endAt }: CalendarEventDto) => {
  const time = allDay
    ? messages.agenda.allDay.toLowerCase()
    : [startAt, endAt].flatMap((instant) => (instant ? [zonedParts(instant).time] : [])).join(' a ');
  return `${agendaTitle('dia', date)}, ${time}`;
};

export { eventName, looks, tagStyle, whenText };
export type { Labels };
