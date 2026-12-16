'use client';

import type { PatientDetail } from '@app/shared';
import { PencilSimpleIcon } from '@/components/icons/glyphs/PencilSimpleIcon';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/ToastProvider';
import { patientsApi } from '@/lib/api/patients';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { toFormValues } from '@/lib/patients/patientForm';
import { LoadError } from '../LoadError';
import { PatientForm } from '../PatientForm';
import { PatientPdfButton } from './PatientPdfButton';
import { PatientStatusActions } from './PatientStatusActions';
import { PatientSummaryView } from './PatientSummaryView';

type DataTabProps = {
  patient: PatientDetail;
  editing: boolean;
  onEditing: (editing: boolean) => void;
  onSaved: (patient: PatientDetail) => void;
  onRemoved: () => void;
};

const DataTab = ({ patient, editing, onEditing, onSaved, onRemoved }: DataTabProps) => {
  const notify = useToast();
  const tags = useResource('tags', patientsApi.tags);

  if (tags.error) return <LoadError message={tags.error} onRetry={tags.retry} />;
  if (!tags.data) return <Skeleton className="h-40" />;

  if (editing) {
    return (
      <PatientForm
        initial={toFormValues(patient)}
        tags={tags.data}
        submitLabel={messages.patientForm.save}
        onCancel={() => onEditing(false)}
        onSubmit={async (input) => {
          onSaved(await patientsApi.update(patient.id, input));
          onEditing(false);
          notify(messages.patientForm.saved);
        }}
      />
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-start gap-2">
        <Button onClick={() => onEditing(true)}>
          <PencilSimpleIcon weight="bold" size={18} aria-hidden="true" />
          {messages.file.edit}
        </Button>
        <PatientPdfButton patientId={patient.id} />
      </div>
      <PatientSummaryView patient={patient} tags={tags.data} />
      <PatientStatusActions patient={patient} onSaved={onSaved} onRemoved={onRemoved} />
    </>
  );
};

export { DataTab };
