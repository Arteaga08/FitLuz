import type { ConsentStatus, MetricCatalogDto, PatientBalanceDto, PatientDetail, PatientSex, PlanStatus, PlanSummary } from '@app/shared';
import { EMPTY_VALUE, ageOn, formatDay, formatInstantDay, formatMoney, formatNumber } from '../../utils/pdfFormat';
import { catalogRefs, readMetric } from '../trackingAnalytics';
import type { DatedValues } from '../trackingAnalytics';
import type { PdfSection, PdfTable } from './types';

type RecordInput = {
  patient: PatientDetail;
  tagNames: string[];
  latest: DatedValues | undefined;
  plans: PlanSummary[];
  balance: PatientBalanceDto;
  catalog: MetricCatalogDto;
  today: string;
};
type RecordView = { patientName: string; sections: PdfSection[]; plans: PdfTable | null };

const SEX_LABELS: Record<PatientSex, string> = { female: 'Mujer', male: 'Hombre', other: 'Otro' };
const CONSENT_LABELS: Record<ConsentStatus, string> = { pending: 'Pendiente', accepted: 'Aceptado', renewal_required: 'Requiere renovar' };
const PLAN_STATUS_LABELS: Record<PlanStatus, string> = { draft: 'Borrador', active: 'Activo', archived: 'Archivado' };

const consentText = ({ consentStatus, consent }: PatientDetail): string => {
  const label = CONSENT_LABELS[consentStatus];
  return consent ? `${label} (versión ${consent.noticeVersion}, ${formatInstantDay(consent.acceptedAt)})` : label;
};

const balanceText = ({ pendingCents, pendingCount }: PatientBalanceDto): string =>
  pendingCount === 0 ? 'Sin adeudos' : `${formatMoney(pendingCents)} (${pendingCount} ${pendingCount === 1 ? 'cita' : 'citas'})`;

const measurementSection = (latest: DatedValues, catalog: MetricCatalogDto): PdfSection => ({
  title: `Última medición · ${formatDay(latest.date)}`,
  fields: catalogRefs(catalog).flatMap(({ key, label, unit }) => {
    const value = readMetric(latest.values, key);
    return value === undefined ? [] : [{ label, value: `${formatNumber(value)} ${unit}` }];
  }),
});

// The practitioner's own copy: every field of the record, clinical ones included.
const buildRecordView = ({ patient, tagNames, latest, plans, balance, catalog, today }: RecordInput): RecordView => {
  const field = (label: string, value: string | null) => ({ label, value: value || EMPTY_VALUE });
  const sections: PdfSection[] = [
    {
      title: 'Datos generales',
      fields: [
        field('Teléfono', patient.phone),
        field('Correo', patient.email),
        field('Nacimiento', formatDay(patient.birthDate)),
        field('Edad', `${ageOn(patient.birthDate, today)} años`),
        field('Sexo', SEX_LABELS[patient.sex]),
        field('Estatura', `${formatNumber(patient.heightCm)} cm`),
        field('Objetivo', patient.goal),
        field('Estado', patient.status === 'active' ? 'Activo' : 'Inactivo'),
        field('Etiquetas', tagNames.join(', ')),
        field('Alta', formatInstantDay(patient.createdAt)),
      ],
    },
    {
      title: 'Salud y notas',
      fields: [
        field('Lesiones', patient.injuries),
        field('Alergias', patient.allergies),
        field('Padecimientos', patient.conditions),
        field('Notas', patient.notes),
      ],
    },
    {
      title: 'Consentimiento y cobros',
      fields: [field('Consentimiento', consentText(patient)), field('Saldo pendiente', balanceText(balance))],
    },
    ...(latest ? [measurementSection(latest, catalog)] : []),
  ];
  const planTable: PdfTable | null =
    plans.length === 0
      ? null
      : {
          columns: ['Plan', 'Inicio', 'Fin', 'Estado'],
          rows: plans.map((item) => [item.title, formatDay(item.startDate), formatDay(item.endDate), PLAN_STATUS_LABELS[item.status]]),
        };
  return { patientName: `${patient.firstName} ${patient.lastName}`, sections, plans: planTable };
};

export { buildRecordView };
export type { RecordInput, RecordView };
