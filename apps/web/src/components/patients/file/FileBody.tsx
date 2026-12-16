'use client';

import type { PatientDetail } from '@app/shared';
import { Tabs } from '@/components/ui/Tabs';
import { messages } from '@/lib/messages/es-MX';
import type { FileTab } from '../useFileParams';
import { ConsentTab } from './ConsentTab';
import { DataTab } from './DataTab';
import { AppointmentsTab } from './appointments/AppointmentsTab';
import { LibraryTab } from './LibraryTab';
import { PlansTab } from './plans/PlansTab';
import { TrackingTab } from './tracking/TrackingTab';

const text = messages.file;
const tabs = [
  { id: 'datos', label: text.data },
  { id: 'seguimiento', label: text.tracking },
  { id: 'planes', label: text.plans },
  { id: 'libreta', label: text.library },
  { id: 'citas', label: text.visits },
  { id: 'consentimiento', label: text.consent },
] as const;

type FileBodyProps = {
  tab: FileTab;
  onTab: (tab: FileTab) => void;
  onClose: () => void;
  onChanged: () => void;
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

export { FileBody };
export type { FileBodyProps };
