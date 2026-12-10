import type { ComparisonDto, MeasurementDto, SeriesDto } from '@app/shared';
import type { MeasurementChanges, MeasurementInput } from '@/lib/tracking/measurementForm';
import type { MetricKey } from '@/lib/tracking/metrics';
import { api } from './client';

// The most the API gives at once. A patient measured every week needs a second page after two years.
const PAGE_LIMIT = 100;

const all = (patientId: string) => `/patients/${encodeURIComponent(patientId)}/measurements`;
const one = (patientId: string, id: string) => `${all(patientId)}/${encodeURIComponent(id)}`;

const listPage = (patientId: string, page: number) =>
  api.page<MeasurementDto>(`${all(patientId)}?page=${page}&limit=${PAGE_LIMIT}`);

/** Every record, newest first. */
const listAll = async (patientId: string): Promise<MeasurementDto[]> => {
  const first = await listPage(patientId, 1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(first.meta.pages - 1, 0) }, (_, index) => listPage(patientId, index + 2)),
  );
  return [first, ...rest].flatMap((page) => page.items);
};

const measurementsApi = {
  listAll,
  create: (patientId: string, input: MeasurementInput) => api.post<MeasurementDto>(all(patientId), input),
  update: (patientId: string, id: string, changes: MeasurementChanges) =>
    api.patch<MeasurementDto>(one(patientId, id), changes),
  remove: (patientId: string, id: string) => api.delete(one(patientId, id)),
  series: (patientId: string, metric: MetricKey) => api.get<SeriesDto>(`${all(patientId)}/series?metric=${metric}`),
  compare: (patientId: string, from: string, to: string) =>
    api.get<ComparisonDto>(`${all(patientId)}/compare?${new URLSearchParams({ from, to })}`),
  csv: (patientId: string) => api.file(`${all(patientId)}/export.csv`),
  pdf: (patientId: string) => api.file(`${all(patientId)}/export.pdf`),
};

export { measurementsApi };
