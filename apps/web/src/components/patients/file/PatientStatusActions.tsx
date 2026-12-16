'use client';

import type { PatientDetail } from '@app/shared';
import { TrashIcon } from '@/components/icons/glyphs/TrashIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { patientsApi } from '@/lib/api/patients';
import { messages } from '@/lib/messages/es-MX';

type PatientStatusActionsProps = {
  patient: PatientDetail;
  onSaved: (patient: PatientDetail) => void;
  onRemoved: () => void;
};

type Action = 'deactivate' | 'reactivate' | 'remove';

const text = messages.file;
const confirmations = {
  deactivate: text.confirmDeactivate,
  reactivate: text.confirmReactivate,
  remove: text.confirmRemove,
};

const PatientStatusActions = ({ patient, onSaved, onRemoved }: PatientStatusActionsProps) => {
  const notify = useToast();
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const copy = confirmations[action ?? 'deactivate'];

  const ask = (next: Action) => {
    setFailure('');
    setAction(next);
  };

  const confirm = async () => {
    if (!action) return;
    setBusy(true);
    setFailure('');
    try {
      if (action === 'remove') {
        await patientsApi.remove(patient.id);
        notify(copy.done);
        onRemoved();
        return;
      }
      onSaved(await patientsApi.setStatus(patient.id, action === 'deactivate' ? 'inactive' : 'active'));
      notify(copy.done);
      setAction(null);
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-8 flex flex-wrap gap-2 border-t border-border pt-4">
      {patient.status === 'active' ? (
        <Button variant="secondary" onClick={() => ask('deactivate')}>
          {text.deactivate}
        </Button>
      ) : (
        <>
          <Button variant="secondary" onClick={() => ask('reactivate')}>
            {text.reactivate}
          </Button>
          <Button variant="danger" onClick={() => ask('remove')}>
            <TrashIcon weight="bold" size={18} aria-hidden="true" />
            {text.remove}
          </Button>
        </>
      )}
      <ConfirmDialog
        open={action !== null}
        title={copy.title}
        text={copy.text}
        confirm={copy.confirm}
        busyText={copy.busy}
        busy={busy}
        error={failure}
        variant={action === 'remove' ? 'danger' : 'primary'}
        onConfirm={confirm}
        onClose={() => setAction(null)}
      />
    </div>
  );
};

export { PatientStatusActions };
