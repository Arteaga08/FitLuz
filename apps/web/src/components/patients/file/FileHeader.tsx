import type { PatientDetail } from '@app/shared';
import { WhatsappLogoIcon } from '@/components/icons/glyphs/WhatsappLogoIcon';
import { buttonClasses } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { toIso } from '@/lib/dates/calendar';
import { messages } from '@/lib/messages/es-MX';
import { ageFrom } from '@/lib/patients/age';
import { formatMoney } from '@/lib/patients/format';
import { whatsappUrl } from '@/lib/patients/whatsapp';
import { ConsentChip } from '../ConsentChip';

const text = messages.file;

const FileHeader = ({ patient, pendingCents }: { patient: PatientDetail; pendingCents: number }) => (
  <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
    <div className="min-w-0 flex-1 basis-64">
      <p className="text-muted">
        {[text.years(ageFrom(patient.birthDate, toIso(new Date()))), patient.goal].filter(Boolean).join(' · ')}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Chip tone={patient.status === 'active' ? 'ok' : 'neutral'}>
          {patient.status === 'active' ? text.active : text.inactive}
        </Chip>
        <ConsentChip status={patient.consentStatus} />
        {pendingCents > 0 && <Chip tone="bad">{text.owes(formatMoney(pendingCents))}</Chip>}
      </div>
    </div>
    <a href={whatsappUrl(patient.phone)} target="_blank" rel="noopener noreferrer" className={buttonClasses('secondary')}>
      <WhatsappLogoIcon weight="bold" size={18} aria-hidden="true" />
      {text.whatsapp}
    </a>
  </div>
);

export { FileHeader };
