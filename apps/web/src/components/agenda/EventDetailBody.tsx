'use client';

import type { CalendarEventDto } from '@app/shared';
import { AppointmentDetail } from './AppointmentDetail';
import { TaskDetail } from './TaskDetail';

type EventDetailBodyProps = {
  event: CalendarEventDto;
  onChanged: (event: CalendarEventDto) => void;
  onEdit: (event: CalendarEventDto) => void;
  onReschedule: (event: CalendarEventDto) => void;
  onOpenRecord: (patientId: string) => void;
};

const EventDetailBody = ({ event, onChanged, onEdit, onReschedule, onOpenRecord }: EventDetailBodyProps) => {
  if (event.kind === 'task') return <TaskDetail key={event.id} event={event} onChanged={onChanged} onEdit={onEdit} />;
  return (
    <AppointmentDetail key={event.id} event={event} onChanged={onChanged} onEdit={onEdit} onReschedule={onReschedule} onOpenRecord={onOpenRecord} />
  );
};

export { EventDetailBody };
export type { EventDetailBodyProps };
