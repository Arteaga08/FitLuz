import type {
  ConsentDto,
  ConsentLinkDto,
  PatientBalanceDto,
  PatientDetail,
  PatientStatus,
  PatientSummary,
  PortalAccessDto,
  PortalInvitationDto,
  TagDto,
  WorkoutLogDto,
} from '@app/shared';
import type { CommentsBody } from '@/lib/workout/fileComments';
import type { PatientInput } from '@/lib/patients/patientForm';
import { api } from './client';

const PAGE_SIZE = 20;

type ListQuery = { search: string; status: PatientStatus; page: number };

const one = (id: string) => `/patients/${encodeURIComponent(id)}`;

const patientsApi = {
  list: ({ search, status, page }: ListQuery) => {
    const query = new URLSearchParams({
      status,
      page: String(page),
      limit: String(PAGE_SIZE),
    });
    if (search) query.set('search', search);
    return api.page<PatientSummary>(`/patients?${query}`);
  },
  get: (id: string) => api.get<PatientDetail>(one(id)),
  create: (input: PatientInput) => api.post<PatientDetail>('/patients', input),
  update: (id: string, input: PatientInput) => api.patch<PatientDetail>(one(id), input),
  setStatus: (id: string, status: PatientStatus) => api.patch<PatientDetail>(`${one(id)}/status`, { status }),
  remove: (id: string) => api.delete(one(id)),
  balance: (id: string) => api.get<PatientBalanceDto>(`${one(id)}/balance`),
  recordPdf: (id: string) => api.file(`${one(id)}/record.pdf`),
  consents: (id: string) => api.get<ConsentDto[]>(`${one(id)}/consents`),
  consentLink: (id: string) => api.post<ConsentLinkDto>(`${one(id)}/consent-link`),
  access: (id: string) => api.get<PortalAccessDto>(`${one(id)}/portal-access`),
  invite: (id: string) => api.post<PortalInvitationDto>(`${one(id)}/portal-access/invitation`),
  revoke: (id: string) => api.delete(`${one(id)}/portal-access`),
  /** The last thirty days of what the patient logged, newest first. */
  workoutLogs: (id: string) => api.get<WorkoutLogDto[]>(`${one(id)}/workout-logs`),
  commentWorkoutLog: (id: string, logId: string, body: CommentsBody) =>
    api.put<WorkoutLogDto>(`${one(id)}/workout-logs/${encodeURIComponent(logId)}/comments`, body),
  tags: () => api.get<TagDto[]>('/tags'),
};

export { PAGE_SIZE, patientsApi };
