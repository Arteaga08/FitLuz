'use client';

import type { MeasurementDto } from '@app/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { measurementsApi } from '@/lib/api/measurements';
import { formatCalendarDay } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';

type RemoveMeasurementProps = {
  patientId: string;
  record: MeasurementDto;
  disabled: boolean;
  onRemoved: () => void;
};

const text = messages.tracking.form;

const RemoveMeasurement = ({ patientId, record, disabled, onRemoved }: RemoveMeasurementProps) => {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const notify = useToast();

  const remove = async () => {
    setBusy(true);
    setFailure('');
    try {
      await measurementsApi.remove(patientId, record.id);
      notify(text.confirmRemove.done);
      onRemoved();
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="danger" disabled={disabled} onClick={() => setAsking(true)}>
        {text.remove}
      </Button>
      <ConfirmDialog
        open={asking}
        title={text.confirmRemove.title}
        text={text.confirmRemove.text(formatCalendarDay(record.date))}
        confirm={text.confirmRemove.confirm}
        busyText={text.confirmRemove.busy}
        busy={busy}
        error={failure}
        variant="danger"
        onConfirm={remove}
        onClose={() => {
          setAsking(false);
          setFailure('');
        }}
      />
    </>
  );
};

export { RemoveMeasurement };
