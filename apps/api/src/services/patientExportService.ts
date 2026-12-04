import type { ConsentStatus, PatientSex, PatientStatus } from '@app/shared';
import { APP_TIMEZONE, PATIENT_EXPORT_MAX } from '../config/tracking';
import { Patient } from '../models/Patient';
import { Tag } from '../models/Tag';
import { todayInZone } from '../utils/calendarDay';
import { toCsv } from '../utils/csv';
import type { CsvFile } from '../utils/csv';
import { parseListQuery } from '../utils/listQuery';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';
import { buildPatientFilter } from './patientListQuery';
import { toPatientSummary } from './patientMapper';

type PatientExportServiceDeps = {
  audit: Pick<AuditService, 'record'>;
  currentNoticeVersion: () => Promise<number | null>;
};

const HEADERS = [
  'Nombre',
  'Apellidos',
  'Teléfono',
  'Correo',
  'Nacimiento',
  'Sexo',
  'Estatura (cm)',
  'Objetivo',
  'Estado',
  'Etiquetas',
  'Consentimiento',
  'Alta',
];
const SEX_LABELS: Record<PatientSex, string> = { female: 'Mujer', male: 'Hombre', other: 'Otro' };
const STATUS_LABELS: Record<PatientStatus, string> = { active: 'Activo', inactive: 'Inactivo' };
const CONSENT_LABELS: Record<ConsentStatus, string> = {
  pending: 'Pendiente',
  accepted: 'Aceptado',
  renewal_required: 'Requiere renovar',
};

const createPatientExportService = ({ audit, currentNoticeVersion }: PatientExportServiceDeps) => {
  // Same filters as the list, no pagination, capped. The clinical fields are select:false and never read.
  const exportCsv = async (query: Record<string, unknown>, actor: Actor): Promise<CsvFile> => {
    const parsed = parseListQuery(query, { allowedSort: ['lastName'], allowedFilters: ['status', 'tagId'], defaultSort: 'lastName' });
    const [patients, version, tags] = await Promise.all([
      Patient.find(buildPatientFilter(parsed)).sort({ lastName: 1, _id: 1 }).limit(PATIENT_EXPORT_MAX).lean(),
      currentNoticeVersion(),
      Tag.find().lean(),
    ]);
    const tagNames = new Map(tags.map((tag) => [tag._id.toString(), tag.name]));

    const rows = patients.map((patient) => {
      const summary = toPatientSummary(patient, version);
      return [
        patient.firstName,
        patient.lastName,
        patient.phone,
        summary.email,
        patient.birthDate.toISOString().slice(0, 10),
        SEX_LABELS[patient.sex as PatientSex],
        patient.heightCm,
        patient.goal,
        STATUS_LABELS[summary.status],
        summary.tagIds.map((id) => tagNames.get(id)).filter(Boolean).join(', '),
        CONSENT_LABELS[summary.consentStatus],
        summary.createdAt.slice(0, 10),
      ];
    });

    await audit.record({
      actorType: 'user',
      actorId: actor.actorId,
      action: 'export.patients_csv',
      module: 'exports',
      ip: actor.ip,
      after: { count: rows.length },
    });
    return { csv: toCsv(HEADERS, rows), filename: `pacientes-${todayInZone(new Date(), APP_TIMEZONE)}.csv` };
  };

  return { exportCsv };
};

type PatientExportService = ReturnType<typeof createPatientExportService>;

export { createPatientExportService };
export type { PatientExportService };
