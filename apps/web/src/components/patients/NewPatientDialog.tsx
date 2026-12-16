'use client';

import type { ComponentProps } from 'react';
import { deferred } from '@/components/ui/deferred';
import { Dialog } from '@/components/ui/Dialog';
import { DialogSkeleton } from '@/components/ui/DialogSkeleton';
import { useToast } from '@/components/ui/ToastProvider';
import { patientsApi } from '@/lib/api/patients';
import { messages } from '@/lib/messages/es-MX';
import { emptyPatientForm } from '@/lib/patients/patientForm';
import type { PatientForm } from './PatientForm';

const form = deferred<ComponentProps<typeof PatientForm>>(() => import('./PatientForm').then((module) => module.PatientForm), DialogSkeleton);

type NewPatientDialogProps = { open: boolean; onClose: () => void; onCreated: (id: string) => void };

const NewPatientDialog = ({ open, onClose, onCreated }: NewPatientDialogProps) => {
  const notify = useToast();

  return (
    <Dialog open={open} onClose={onClose} title={messages.patients.new} keepOnBackdrop>
      <form.Component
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

const preloadNewPatientForm = form.preload;

export { NewPatientDialog, preloadNewPatientForm };
