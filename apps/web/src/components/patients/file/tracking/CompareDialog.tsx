'use client';

import { Dialog } from '@/components/ui/Dialog';
import { messages } from '@/lib/messages/es-MX';
import { CompareDates } from './CompareDates';

type CompareDialogProps = {
  open: boolean;
  patientId: string;
  /** The days with a record, newest first. */
  dates: string[];
  onClose: () => void;
};

const CompareDialog = ({ open, patientId, dates, onClose }: CompareDialogProps) => (
  <Dialog open={open} onClose={onClose} title={messages.tracking.compare.title}>
    <CompareDates patientId={patientId} dates={dates} />
  </Dialog>
);

export { CompareDialog };
