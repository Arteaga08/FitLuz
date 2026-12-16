'use client';

import type { CalendarEventDto } from '@app/shared';
import { EditAppointmentForm } from './EditAppointmentForm';
import type { FormTarget } from './EventFormDialog';
import { NewAppointmentForm } from './NewAppointmentForm';
import { RescheduleForm } from './RescheduleForm';
import { TaskForm } from './TaskForm';

type EventFormBodyProps = { target: FormTarget; onCancel: () => void; onSaved: (event: CalendarEventDto) => void };

const EventFormBody = ({ target, ...form }: EventFormBodyProps) => {
  if (target.type === 'appointment') return <NewAppointmentForm day={target.day} time={target.time} patient={target.patient} {...form} />;
  if (target.type === 'task') return <TaskForm {...form} />;
  if (target.type === 'reschedule') return <RescheduleForm event={target.event} {...form} />;
  if (target.event.kind === 'task') return <TaskForm event={target.event} {...form} />;
  return <EditAppointmentForm event={target.event} {...form} />;
};

export { EventFormBody };
export type { EventFormBodyProps };
