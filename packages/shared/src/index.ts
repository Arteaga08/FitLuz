type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  pages: number;
};

type ApiResponse<T = unknown> = {
  status: 'success' | 'error';
  message: string;
  data?: T;
  meta?: PaginationMeta;
};

// What the login endpoint asks the client to do next.
type AuthNextStep = 'verify' | 'setup';

// Shape returned by GET /auth/me.
type AuthUser = {
  id: string;
  email: string;
  twoFactorEnabled: boolean;
};

type PatientStatus = 'active' | 'inactive';
type PatientSex = 'female' | 'male' | 'other';
// pending: never accepted · accepted: accepted the current notice · renewal_required: accepted an older version.
type ConsentStatus = 'pending' | 'accepted' | 'renewal_required';

type TagDto = { id: string; name: string; color: string };

type SettingsDto = {
  practitionerName: string;
  clinicName: string;
  primaryColor: string | null;
  defaultFeeCents: number;
  waMessageTemplate: string;
  logo: string | null;
};

// Categories (muscle groups) and equipment share one shape: both are lists the practitioner edits.
// isCustom is false for the ones created by seed-defaults.
type LibraryTermDto = { id: string; name: string; active: boolean; isCustom: boolean };

type ExerciseDto = {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  equipmentId: string;
  equipmentName: string;
  // Public URL of the photo; the storage public id never leaves the server.
  imageUrl: string | null;
  isCustom: boolean;
  active: boolean;
};

type FoodDto = { id: string; name: string; defaultPortion: string };

type PatientSummary = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  status: PatientStatus;
  tagIds: string[];
  consentStatus: ConsentStatus;
  createdAt: string;
};

type ClinicalValues = { injuries: string; allergies: string; conditions: string; notes: string };

type PatientDetail = PatientSummary &
  ClinicalValues & {
    birthDate: string;
    sex: PatientSex;
    heightCm: number;
    goal: string;
    consent: { noticeVersion: number; acceptedAt: string } | null;
  };

type PrivacyNoticeDto = { version: number; text: string; hash: string; publishedAt: string };
type PrivacyNoticeListItem = { version: number; hash: string; publishedAt: string };
type PublicNoticeView = {
  clinicName: string;
  notice: { version: number; text: string; publishedAt: string };
};
type ConsentLinkDto = { url: string; expiresAt: string };
type ConsentDto = { noticeVersion: number; noticeHash: string; acceptedAt: string; ip: string | null; userAgent: string | null };

type BuiltinMetricKey =
  | 'weightKg'
  | 'bmi'
  | 'bodyFatPct'
  | 'visceralFat'
  | 'muscleMassKg'
  | 'musclePct'
  | 'bodyAge'
  | 'waistCm'
  | 'hipCm'
  | 'chestCm'
  | 'armCm'
  | 'thighCm'
  | 'calfCm';

type BuiltinMetricDto = { key: BuiltinMetricKey; label: string; unit: string; computed: boolean };
type MetricDefinitionDto = { id: string; label: string; unit: string; active: boolean };
type MetricCatalogDto = { builtin: BuiltinMetricDto[]; custom: MetricDefinitionDto[] };

type CustomValue = { definitionId: string; value: number };

// What is stored (encrypted) for one measurement. bmi and heightCmSnapshot are always set by the server.
type MeasurementValues = {
  weightKg: number;
  bmi: number;
  heightCmSnapshot: number;
  bodyFatPct?: number;
  visceralFat?: number;
  muscleMassKg?: number;
  musclePct?: number;
  bodyAge?: number;
  waistCm?: number;
  hipCm?: number;
  chestCm?: number;
  armCm?: number;
  thighCm?: number;
  calfCm?: number;
  custom: CustomValue[];
  notes: string;
};

type MeasurementDto = MeasurementValues & {
  id: string;
  patientId: string;
  // Calendar day, YYYY-MM-DD.
  date: string;
  createdAt: string;
  updatedAt: string;
};

type SeriesPoint = { date: string; value: number };
type SeriesDto = { metric: { key: string; label: string; unit: string }; points: SeriesPoint[] };

type ComparisonRow = {
  key: string;
  label: string;
  unit: string;
  fromValue: number | null;
  toValue: number | null;
  diff: number | null;
};
type ComparisonDto = { from: string; to: string; rows: ComparisonRow[] };

export type {
  ApiResponse,
  AuthNextStep,
  AuthUser,
  BuiltinMetricDto,
  BuiltinMetricKey,
  ClinicalValues,
  ComparisonDto,
  ComparisonRow,
  ConsentDto,
  ConsentLinkDto,
  ConsentStatus,
  CustomValue,
  ExerciseDto,
  FoodDto,
  LibraryTermDto,
  MeasurementDto,
  MeasurementValues,
  MetricCatalogDto,
  MetricDefinitionDto,
  PaginationMeta,
  PatientDetail,
  PatientSex,
  PatientStatus,
  PatientSummary,
  PrivacyNoticeDto,
  PrivacyNoticeListItem,
  PublicNoticeView,
  SeriesDto,
  SeriesPoint,
  SettingsDto,
  TagDto,
};
