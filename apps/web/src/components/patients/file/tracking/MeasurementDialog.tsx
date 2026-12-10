'use client';

import { Dialog } from '@/components/ui/Dialog';
import { messages } from '@/lib/messages/es-MX';
import { MeasurementForm } from './MeasurementForm';
import type { Editing } from './TrackingTab';

type MeasurementDialogProps = {
  patientId: string;
  target: Editing;
  onClose: () => void;
  /** Saved or removed. */
  onChanged: () => void;
};

const text = messages.tracking.form;

const MeasurementDialog = ({ patientId, target, onClose, onChanged }: MeasurementDialogProps) => {
  const saved = target === 'new' ? null : target;

  return (
    <Dialog open={target !== null} onClose={onClose} title={saved ? text.editTitle : text.newTitle} keepOnBackdrop>
      <MeasurementForm
        key={saved?.id ?? 'new'}
        patientId={patientId}
        saved={saved}
        onCancel={onClose}
        onChanged={onChanged}
      />
    </Dialog>
  );
};

export { MeasurementDialog };
