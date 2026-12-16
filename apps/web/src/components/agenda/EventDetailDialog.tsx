'use client';

import type { CalendarEventDto } from '@app/shared';
import { deferred } from '@/components/ui/deferred';
import { Dialog } from '@/components/ui/Dialog';
import { DialogSkeleton } from '@/components/ui/DialogSkeleton';
import { eventName, whenText } from './eventLook';
import type { EventDetailBodyProps } from './EventDetailBody';

type EventDetailDialogProps = {
  event: CalendarEventDto | null;
  onClose: () => void;
  onChanged: (event: CalendarEventDto) => void;
  onEdit: (event: CalendarEventDto) => void;
  onReschedule: (event: CalendarEventDto) => void;
  onOpenRecord: (patientId: string) => void;
};

const detailBody = deferred<EventDetailBodyProps>(() => import('./EventDetailBody').then((module) => module.EventDetailBody), DialogSkeleton);

const EventDetailDialog = ({ event, onClose, onChanged, onEdit, onReschedule, onOpenRecord }: EventDetailDialogProps) => (
  <Dialog
    open={event !== null}
    onClose={onClose}
    title={event ? eventName(event) : ''}
    header={event && <p className="text-muted">{whenText(event)}</p>}
  >
    {event && <detailBody.Component event={event} onChanged={onChanged} onEdit={onEdit} onReschedule={onReschedule} onOpenRecord={onOpenRecord} />}
  </Dialog>
);

const preloadEventDetail = detailBody.preload;

export { EventDetailDialog, preloadEventDetail };
