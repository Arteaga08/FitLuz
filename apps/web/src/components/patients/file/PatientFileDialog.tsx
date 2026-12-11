'use client';

import type { PatientDetail } from '@app/shared';
import { useState } from 'react';
import { useAgendaActions } from '@/components/agenda/AgendaProvider';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { Tabs } from '@/components/ui/Tabs';
import { patientsApi } from '@/lib/api/patients';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { LoadError } from '../LoadError';
import type { FileTab } from '../useFileParams';
import { ConsentTab } from './ConsentTab';
import { DataTab } from './DataTab';
import { AppointmentsTab } from './appointments/AppointmentsTab';
import { FileHeader } from './FileHeader';
import { LibraryTab } from './LibraryTab';
import { PlansTab } from './plans/PlansTab';
import { TrackingTab } from './tracking/TrackingTab';

type PatientFileDialogProps = {
  patientId: string | null;
  tab: FileTab;
  onTab: (tab: FileTab) => void;
  onClose: () => void;
  onChanged: () => void;
};

const text = messages.file;
const tabs = [
  { id: 'datos', label: text.data },
  { id: 'seguimiento', label: text.tracking },
  { id: 'planes', label: text.plans },
  { id: 'libreta', label: text.library },
  { id: 'citas', label: text.visits },
  { id: 'consentimiento', label: text.consent },
] as const;

type FileBodyProps = Omit<PatientFileDialogProps, 'patientId'> & {
  patient: PatientDetail;
  editing: boolean;
  onEditing: (editing: boolean) => void;
  onPatient: (patient: PatientDetail) => void;
};

const FileBody = ({ patient, tab, onTab, onClose, onChanged, editing, onEditing, onPatient }: FileBodyProps) => (
  <Tabs label={text.tabs} tabs={tabs} value={tab} onChange={onTab}>
    {/* While editing it stays mounted, so looking at another tab does not lose what was typed. */}
    {(tab === 'datos' || editing) && (
      <div hidden={tab !== 'datos'}>
        <DataTab
          patient={patient}
          editing={editing}
          onEditing={onEditing}
          onSaved={(saved) => {
            onPatient(saved);
            onChanged();
          }}
          onRemoved={() => {
            onClose();
            onChanged();
          }}
        />
      </div>
    )}
    {tab === 'seguimiento' && <TrackingTab patient={patient} />}
    {tab === 'planes' && <PlansTab patient={patient} />}
    {tab === 'libreta' && <LibraryTab patient={patient} />}
    {tab === 'citas' && <AppointmentsTab patient={patient} />}
    {tab === 'consentimiento' && <ConsentTab patient={patient} />}
  </Tabs>
);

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
        <div aria-busy="true" aria-label={text.loading} className="flex flex-col gap-3">
          <Skeleton className="h-11" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : (
        <FileBody {...props} patient={data} editing={editing} onEditing={setEditing} onPatient={patient.setData} />
      )}
    </Dialog>
  );
};

const PatientFileDialog = (props: PatientFileDialogProps) =>
  props.patientId ? <FileContent {...props} key={props.patientId} patientId={props.patientId} /> : null;

export { PatientFileDialog };
