'use client';

import type { PatientDetail, TagDto } from '@app/shared';
import { formatCompactDay } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { formatPhone } from '@/lib/patients/format';
import { CLINICAL_LIMITS, type ClinicalField } from '@/lib/patients/patientForm';

const form = messages.patientForm;
const text = messages.file;

// Longer than this does not fit in half a card on a phone, so it takes the whole row.
const HALF_ROW_CHARS = 18;

// Two columns that line up in both cards; "dense" lets a short value fill the gap a long one leaves.
const Card = ({ title, rows }: { title: string; rows: [string, string][] }) => (
  <section className="rounded-panel bg-raised p-4">
    <h3 className="mb-3 text-base font-semibold">{title}</h3>
    <dl className="grid grid-flow-row-dense grid-cols-2 gap-x-4 gap-y-3">
      {rows.map(([label, value]) => (
        <div key={label} className={`min-w-0 ${value.length > HALF_ROW_CHARS ? 'col-span-2' : ''}`}>
          <dt className="text-[0.8125rem] font-semibold text-muted">{label}</dt>
          <dd className="break-words whitespace-pre-line">{value || text.none}</dd>
        </div>
      ))}
    </dl>
  </section>
);

const PatientSummaryView = ({ patient, tags }: { patient: PatientDetail; tags: TagDto[] }) => (
  <div className="grid gap-3 md:grid-cols-2">
    <Card
      title={text.profile}
      rows={[
        [form.phone, formatPhone(patient.phone)],
        [text.birth, formatCompactDay(patient.birthDate)],
        [form.sex, form.sexOptions[patient.sex]],
        [text.height, text.cm(patient.heightCm)],
        [messages.auth.login.email, patient.email ?? ''],
        [
          form.tags,
          tags
            .filter((tag) => patient.tagIds.includes(tag.id))
            .map((tag) => tag.name)
            .join(' · '),
        ],
      ]}
    />
    <Card
      title={form.clinical}
      rows={(Object.keys(CLINICAL_LIMITS) as ClinicalField[]).map((field) => [form[field], patient[field]])}
    />
  </div>
);

export { PatientSummaryView };
