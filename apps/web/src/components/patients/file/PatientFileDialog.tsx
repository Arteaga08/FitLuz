'use client';

import { useEffect, useState } from 'react';
import { useAgendaActions } from '@/components/agenda/AgendaProvider';
import { deferred } from '@/components/ui/deferred';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { patientsApi } from '@/lib/api/patients';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { LoadError } from '../LoadError';
import type { FileTab } from '../useFileParams';
import type { FileBodyProps } from './FileBody';
import { FileHeader } from './FileHeader';

type PatientFileDialogProps = {
  patientId: string | null;
  tab: FileTab;
  onTab: (tab: FileTab) => void;
  onClose: () => void;
  onChanged: () => void;
};

const text = messages.file;

const FileSkeleton = () => (
  <div aria-busy="true" aria-label={text.loading} className="flex flex-col gap-3">
    <Skeleton className="h-11" />
    <Skeleton className="h-40" />
    <Skeleton className="h-40" />
  </div>
);

// The tabs and all they bring are downloaded apart; the box and the header do not wait for them.
const fileBody = deferred<FileBodyProps>(() => import('./FileBody').then((module) => module.FileBody), FileSkeleton);
// Mounted once per patient, so nothing of one record shows up in the next.
const FileContent = ({ patientId, ...props }: PatientFileDialogProps & { patientId: string }) => {
  // The patient may have accepted on their phone since the record opened.
  const onConsent = props.tab === 'consentimiento' ? 'consent' : '';
  const patient = useResource(patientId, () => patientsApi.get(patientId), onConsent);
  const { revision } = useAgendaActions();
  // An appointment marked attended or paid changes what is owed.
  const balance = useResource(patientId, () => patientsApi.balance(patientId), String(revision));
  const [editing, setEditing] = useState(false);
  const { data, error } = patient;
  // Asked for along with the patient, not after them.
  useEffect(() => void fileBody.preload().catch(() => {}), []);

  return (
    <Dialog
      open
      wide
      onClose={props.onClose}
      keepOnBackdrop={editing}
      title={data ? `${data.firstName} ${data.lastName}` : text.title}
      header={data && <FileHeader patient={data} pendingCents={balance.data?.pendingCents ?? 0} />}
    >
      {!data && error ? (
        <LoadError message={error} onRetry={patient.retry} />
      ) : !data ? (
        <FileSkeleton />
      ) : (
        <fileBody.Component {...props} patient={data} editing={editing} onEditing={setEditing} onPatient={patient.setData} />
      )}
    </Dialog>
  );
};

const PatientFileDialog = (props: PatientFileDialogProps) =>
  props.patientId ? <FileContent {...props} key={props.patientId} patientId={props.patientId} /> : null;

const preloadPatientFile = fileBody.preload;

export { PatientFileDialog, preloadPatientFile };
