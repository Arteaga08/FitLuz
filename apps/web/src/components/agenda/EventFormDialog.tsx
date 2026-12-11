'use client';

import type { CalendarEventDto } from '@app/shared';
import { Dialog } from '@/components/ui/Dialog';
import { messages } from '@/lib/messages/es-MX';
import { EditAppointmentForm } from './EditAppointmentForm';
import { eventName, whenText } from './eventLook';
import { NewAppointmentForm } from './NewAppointmentForm';
import { TaskForm } from './TaskForm';

const text = messages.agenda.form;

type FormTarget =
  | { type: 'appointment'; day?: string; time?: string }
  | { type: 'task' }
  | { type: 'edit'; event: CalendarEventDto };

type EventFormDialogProps = {
  target: FormTarget | null;
  onClose: () => void;
  onSaved: (event: CalendarEventDto) => void;
};

const titleOf = (target: FormTarget | null) => {
  if (target?.type === 'edit') return target.event.kind === 'task' ? text.editTask : text.editAppointment;
  return target?.type === 'task' ? text.newTask : text.newAppointment;
};

const EventFormDialog = ({ target, onClose, onSaved }: EventFormDialogProps) => {
  const form = { onCancel: onClose, onSaved };
  const edited = target?.type === 'edit' ? target.event : undefined;

  return (
    <Dialog
      open={target !== null}
      onClose={onClose}
      title={titleOf(target)}
      header={
        edited?.kind === 'appointment' && <p className="text-muted">{`${eventName(edited)} · ${whenText(edited)}`}</p>
      }
      keepOnBackdrop
    >
      {target?.type === 'appointment' && <NewAppointmentForm day={target.day} time={target.time} {...form} />}
      {target?.type === 'task' && <TaskForm {...form} />}
      {edited?.kind === 'task' && <TaskForm event={edited} {...form} />}
      {edited?.kind === 'appointment' && <EditAppointmentForm event={edited} {...form} />}
    </Dialog>
  );
};

export { EventFormDialog };
export type { FormTarget };
