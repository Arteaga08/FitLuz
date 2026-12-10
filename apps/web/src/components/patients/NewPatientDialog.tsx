'use client';

import { Dialog } from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/ToastProvider';
import { patientsApi } from '@/lib/api/patients';
import { messages } from '@/lib/messages/es-MX';
import { emptyPatientForm } from '@/lib/patients/patientForm';
import { PatientForm } from './PatientForm';

type NewPatientDialogProps = { open: boolean; onClose: () => void; onCreated: (id: string) => void };

const NewPatientDialog = ({ open, onClose, onCreated }: NewPatientDialogProps) => {
  const notify = useToast();

  return (
    <Dialog open={open} onClose={onClose} title={messages.patients.new} keepOnBackdrop>
      <PatientForm
        initial={emptyPatientForm()}
        submitLabel={messages.patientForm.create}
        onCancel={onClose}
        onSubmit={async (input) => {
          const created = await patientsApi.create(input);
          notify(messages.patientForm.created);
          onCreated(created.id);
        }}
      />
    </Dialog>
  );
};

export { NewPatientDialog };
