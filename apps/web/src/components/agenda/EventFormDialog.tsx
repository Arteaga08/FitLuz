'use client';

import type { CalendarEventDto } from '@app/shared';
import { deferred } from '@/components/ui/deferred';
import { Dialog } from '@/components/ui/Dialog';
import { DialogSkeleton } from '@/components/ui/DialogSkeleton';
import { messages } from '@/lib/messages/es-MX';
import type { EventFormBodyProps } from './EventFormBody';
import { eventName, whenText } from './eventLook';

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

const formBody = deferred<EventFormBodyProps>(() => import('./EventFormBody').then((module) => module.EventFormBody), DialogSkeleton);

const EventFormDialog = ({ target, onClose, onSaved }: EventFormDialogProps) => {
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
      {target && <formBody.Component target={target} onCancel={onClose} onSaved={onSaved} />}
    </Dialog>
  );
};

const preloadEventForm = formBody.preload;

export { EventFormDialog, preloadEventForm };
export type { AppointmentPreset, FormTarget };
