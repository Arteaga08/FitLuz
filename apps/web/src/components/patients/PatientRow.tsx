import type { PatientSummary } from '@app/shared';
import { formatPhone } from '@/lib/patients/format';
import { ConsentChip } from './ConsentChip';

type PatientRowProps = { patient: PatientSummary; tagNames: string[]; onOpen: () => void };

const PatientRow = ({ patient, tagNames, onOpen }: PatientRowProps) => (
  <li>
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-[68px] w-full flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-left -outline-offset-4 hover:bg-raised"
    >
      <span className="min-w-0 flex-1 basis-56">
        <span className="block truncate font-semibold">
          {patient.firstName} {patient.lastName}
        </span>
        <span className="block truncate text-[0.8125rem] text-muted">
          {[formatPhone(patient.phone), patient.goal, ...tagNames].filter(Boolean).join(' · ')}
        </span>
      </span>
      <ConsentChip status={patient.consentStatus} />
    </button>
  </li>
);

export { PatientRow };
