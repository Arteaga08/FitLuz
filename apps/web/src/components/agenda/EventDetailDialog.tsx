'use client';

import type { CalendarEventDto } from '@app/shared';
import { Dialog } from '@/components/ui/Dialog';
import { AppointmentDetail } from './AppointmentDetail';
import { eventName, whenText } from './eventLook';
import { TaskDetail } from './TaskDetail';

type EventDetailDialogProps = {
  event: CalendarEventDto | null;
  onClose: () => void;
  onChanged: (event: CalendarEventDto) => void;
  onEdit: (event: CalendarEventDto) => void;
  onReschedule: (event: CalendarEventDto) => void;
  onOpenRecord: (patientId: string) => void;
};

const EventDetailDialog = ({ event, onClose, onChanged, onEdit, onReschedule, onOpenRecord }: EventDetailDialogProps) => (
  <Dialog
    open={event !== null}
    onClose={onClose}
    title={event ? eventName(event) : ''}
    header={event && <p className="text-muted">{whenText(event)}</p>}
  >
    {event?.kind === 'task' && <TaskDetail key={event.id} event={event} onChanged={onChanged} onEdit={onEdit} />}
    {event?.kind === 'appointment' && (
      <AppointmentDetail
        key={event.id}
        event={event}
        onChanged={onChanged}
        onEdit={onEdit}
        onReschedule={onReschedule}
        onOpenRecord={onOpenRecord}
      />
    )}
  </Dialog>
);

export { EventDetailDialog };
