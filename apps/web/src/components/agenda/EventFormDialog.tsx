'use client';

import type { CalendarEventDto } from '@app/shared';
import { Dialog } from '@/components/ui/Dialog';
import { messages } from '@/lib/messages/es-MX';
import { EditAppointmentForm } from './EditAppointmentForm';
import { eventName, whenText } from './eventLook';
import { NewAppointmentForm } from './NewAppointmentForm';
import { RescheduleForm } from './RescheduleForm';
import { TaskForm } from './TaskForm';

const text = messages.agenda.form;

/** What a new appointment already knows: the tapped slot, or the patient whose record is open. */
type AppointmentPreset = { day?: string; time?: string; patient?: { id: string; name: string } };

type FormTarget =
  | ({ type: 'appointment' } & AppointmentPreset)
  | { type: 'task' }
  | { type: 'edit'; event: CalendarEventDto }
  | { type: 'reschedule'; event: CalendarEventDto };

type EventFormDialogProps = {
  target: FormTarget | null;
  onClose: () => void;
  onSaved: (event: CalendarEventDto) => void;
};

const titleOf = (target: FormTarget | null) => {
  if (target?.type === 'reschedule') return messages.agenda.reschedule.title;
  if (target?.type === 'edit') return target.event.kind === 'task' ? text.editTask : text.editAppointment;
  return target?.type === 'task' ? text.newTask : text.newAppointment;
};

const EventFormDialog = ({ target, onClose, onSaved }: EventFormDialogProps) => {
  const form = { onCancel: onClose, onSaved };
  const edited = target?.type === 'edit' ? target.event : undefined;
  const moved = target?.type === 'reschedule' ? target.event : undefined;
  const appointment = moved ?? (edited?.kind === 'appointment' ? edited : undefined);

  return (
    <Dialog
      open={target !== null}
      onClose={onClose}
      title={titleOf(target)}
      header={
        appointment && (
          <p className="text-muted">
            {`${eventName(appointment)} · ${moved ? messages.agenda.reschedule.now(whenText(moved)) : whenText(appointment)}`}
          </p>
        )
      }
      keepOnBackdrop
    >
      {target?.type === 'appointment' && <NewAppointmentForm day={target.day} time={target.time} patient={target.patient} {...form} />}
      {target?.type === 'task' && <TaskForm {...form} />}
      {edited?.kind === 'task' && <TaskForm event={edited} {...form} />}
      {edited?.kind === 'appointment' && <EditAppointmentForm event={edited} {...form} />}
      {moved && <RescheduleForm event={moved} {...form} />}
    </Dialog>
  );
};

export { EventFormDialog };
export type { AppointmentPreset, FormTarget };
