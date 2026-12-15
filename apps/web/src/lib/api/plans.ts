import type { PlanDetail, PlanSummary } from '@app/shared';
import type { PlanChanges } from '@/lib/plans/planDraft';
import type { PlanForm } from '@/lib/plans/planForm';
import { api } from './client';

const ofPatient = (patientId: string) => `/patients/${encodeURIComponent(patientId)}/plans`;
const one = (id: string) => `/plans/${encodeURIComponent(id)}`;

const plansApi = {
  /** Newest start date first. */
  list: (patientId: string) => api.get<PlanSummary[]>(ofPatient(patientId)),
  get: (id: string) => api.get<PlanDetail>(one(id)),
  create: (patientId: string, input: PlanForm) => api.post<PlanDetail>(ofPatient(patientId), input),
  duplicate: (id: string, input: PlanForm) => api.post<PlanDetail>(`${one(id)}/duplicate`, input),
  update: (id: string, changes: PlanChanges) => api.patch<PlanDetail>(one(id), changes),
  /** Replaces the whole routine or diet of the plan with a copy of the template, and saves it. */
  applyTemplate: (id: string, input: { kind: 'routine' | 'diet'; templateId: string }) =>
    api.post<PlanDetail>(`${one(id)}/apply-template`, input),
  activate: (id: string) => api.post<PlanDetail>(`${one(id)}/activate`),
  remove: (id: string) => api.delete(one(id)),
  pdf: (id: string) => api.file(`${one(id)}/pdf`),
};

export { plansApi };
