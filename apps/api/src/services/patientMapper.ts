import type { ClinicalValues, PatientDetail, PatientSex, PatientStatus, PatientSummary } from '@app/shared';
import { deriveConsentStatus } from '../utils/consentStatus';

// Structural type shared by hydrated and lean documents.
type PatientLike = {
  _id: { toString: () => string };
  firstName: string;
  lastName: string;
  phone: string;
  email?: string | null;
  birthDate: Date;
  sex: string;
  heightCm: number;
  goal?: string | null;
  status: string;
  tagIds: { toString: () => string }[];
  consent?: { noticeVersion?: number | null; acceptedAt?: Date | null } | null;
  createdAt: Date;
};

// Mongoose may leave an empty consent subdocument: "no version" means "never accepted".
const acceptedConsent = (patient: Pick<PatientLike, 'consent'>): { noticeVersion: number; acceptedAt: Date } | null => {
  const { noticeVersion, acceptedAt } = patient.consent ?? {};
  return typeof noticeVersion === 'number' && acceptedAt ? { noticeVersion, acceptedAt } : null;
};

const toPatientSummary = (patient: PatientLike, currentVersion: number | null): PatientSummary => ({
  id: patient._id.toString(),
  firstName: patient.firstName,
  lastName: patient.lastName,
  phone: patient.phone,
  email: patient.email || null,
  status: patient.status as PatientStatus,
  tagIds: patient.tagIds.map((id) => id.toString()),
  consentStatus: deriveConsentStatus(acceptedConsent(patient), currentVersion),
  createdAt: patient.createdAt.toISOString(),
});

const toPatientDetail = (patient: PatientLike, clinical: ClinicalValues, currentVersion: number | null): PatientDetail => {
  const consent = acceptedConsent(patient);
  return {
    ...toPatientSummary(patient, currentVersion),
    ...clinical,
    birthDate: patient.birthDate.toISOString().slice(0, 10),
    sex: patient.sex as PatientSex,
    heightCm: patient.heightCm,
    goal: patient.goal ?? '',
    consent: consent ? { noticeVersion: consent.noticeVersion, acceptedAt: consent.acceptedAt.toISOString() } : null,
  };
};

export { acceptedConsent, toPatientDetail, toPatientSummary };
export type { PatientLike };
