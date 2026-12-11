'use client';

import type { CalendarEventDto } from '@app/shared';
import { Dialog } from '@/components/ui/Dialog';
import { whenText } from './eventLook';
import { TaskDetail } from './TaskDetail';

type TaskDetailDialogProps = {
  event: CalendarEventDto | null;
  onClose: () => void;
  onChanged: (event: CalendarEventDto) => void;
  onEdit: (event: CalendarEventDto) => void;
};

const TaskDetailDialog = ({ event, onClose, onChanged, onEdit }: TaskDetailDialogProps) => (
  <Dialog
    open={event !== null}
    onClose={onClose}
    title={event?.title ?? ''}
    header={event && <p className="text-muted">{whenText(event)}</p>}
  >
    {event && <TaskDetail key={event.id} event={event} onChanged={onChanged} onEdit={onEdit} />}
  </Dialog>
);

export { TaskDetailDialog };
