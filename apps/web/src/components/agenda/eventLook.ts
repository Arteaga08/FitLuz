import type { CalendarEventDto, CalendarLabelDto, EventStatus } from '@app/shared';
import {
  CheckCircleIcon,
  CheckIcon,
  CheckSquareIcon,
  ClockIcon,
  ProhibitIcon,
  SquareIcon,
  XCircleIcon,
} from '@phosphor-icons/react/ssr';
import type { Icon } from '@phosphor-icons/react';
import type { CSSProperties } from 'react';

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

export { eventName, looks, tagStyle };
export type { Labels };
