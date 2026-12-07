import type { MetricCatalogDto, PlanDetail } from '@app/shared';
import { ageOn, formatDay, formatHeight, printable } from '../../utils/pdfFormat';
import type { DatedValues } from '../trackingAnalytics';
import { buildDietCalendar, buildRoutineCalendar } from './planSections';
import type { DietCalendar, RoutineCalendar } from './planSections';
import { buildProgress } from './progressSummary';
import type { ProgressView } from './progressSummary';
import type { PdfField } from './types';

type PatientPlanInput = {
  plan: PlanDetail;
  // Only what the patient's own document shows: no clinical data reaches this view.
  patient: { firstName: string; lastName: string; birthDate: string; heightCm: number };
  history: readonly DatedValues[];
  catalog: MetricCatalogDto;
  today: string;
};
type PatientPlanView = {
  patientName: string;
  planTitle: string;
  range: string;
  generatedOn: string;
  facts: PdfField[];
  progress: ProgressView | null;
  diet: DietCalendar | null;
  routine: RoutineCalendar | null;
};

const buildPatientPlanView = ({ plan, patient, history, catalog, today }: PatientPlanInput): PatientPlanView => {
  const progress = buildProgress(history, catalog);
  return {
    patientName: printable(`${patient.firstName} ${patient.lastName}`),
    planTitle: printable(plan.title),
    range: `${formatDay(plan.startDate)} al ${formatDay(plan.endDate)}`,
    generatedOn: formatDay(today),
    facts: [
      { label: 'Edad', value: `${ageOn(patient.birthDate, today)} años` },
      { label: 'Estatura', value: formatHeight(patient.heightCm) },
      ...(progress?.previous ? [{ label: 'Consulta anterior', value: progress.previous.date }] : []),
      ...(progress ? [{ label: 'Esta consulta', value: progress.current.date }] : []),
    ],
    progress,
    diet: buildDietCalendar(plan.diet),
    routine: buildRoutineCalendar(plan),
  };
};

export { buildPatientPlanView };
export type { PatientPlanInput, PatientPlanView };
