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

export type {
  ApiResponse,
  AuthNextStep,
  AuthUser,
  ClinicalValues,
  ConsentDto,
  ConsentLinkDto,
  ConsentStatus,
  PaginationMeta,
  PatientDetail,
  PatientSex,
  PatientStatus,
  PatientSummary,
  PrivacyNoticeDto,
  PrivacyNoticeListItem,
  PublicNoticeView,
  SettingsDto,
  TagDto,
};
