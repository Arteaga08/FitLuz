import type { CalendarEventDto } from '@app/shared';
import { Chip } from '@/components/ui/Chip';
import { owesPayment } from '@/lib/agenda/appointmentActions';
import { messages } from '@/lib/messages/es-MX';
import { formatMoney } from '@/lib/patients/format';
import { looks, tagStyle, type Labels } from './eventLook';

const chip = 'inline-flex items-center gap-1.5 rounded-full bg-raised px-3 py-1 text-[0.8125rem] font-semibold';
// The same warning colours as in the calendar.
const statusTone: Partial<Record<CalendarEventDto['status'], string>> = {
  pending_confirmation: 'text-warning',
  no_show: 'text-error',
  cancelled: 'text-error',
};

// Label, state and, for appointments, what it costs and whether it was paid.
const StatusChip = ({ status }: { status: CalendarEventDto['status'] }) => {
  const StatusIcon = looks[status].icon;
  return (
    <span className={`${chip} ${statusTone[status] ?? ''}`}>
      <StatusIcon weight="bold" size={14} aria-hidden="true" />
      {messages.agenda.status[status]}
    </span>
  );
};

const EventChips = ({ event, labels }: { event: CalendarEventDto; labels: Labels }) => {
  const label = labels.get(event.labelId);

  return (
    <div className="flex flex-wrap gap-1.5">
      {label && (
        <span className={chip}>
          <span aria-hidden="true" style={tagStyle(event, labels)} className="size-2.5 rounded-full bg-(--tag)" />
          {label.name}
        </span>
      )}
      <StatusChip status={event.status} />
      {event.kind === 'appointment' && <span className={chip}>{formatMoney(event.feeCents ?? 0)}</span>}
      {event.paymentStatus === 'paid' && (event.feeCents ?? 0) > 0 && <Chip tone="ok">{messages.agenda.appointment.paid}</Chip>}
      {owesPayment(event) && <Chip tone="bad">{messages.agenda.appointment.unpaid}</Chip>}
    </div>
  );
};

export { EventChips, StatusChip };
