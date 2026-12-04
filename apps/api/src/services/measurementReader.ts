import type { ComparisonDto, MeasurementDto, MetricCatalogDto, PaginationMeta, SeriesDto } from '@app/shared';
import { MAX_SERIES_POINTS } from '../config/tracking';
import { Measurement } from '../models/Measurement';
import { AppError } from '../utils/AppError';
import { formatCalendarDay } from '../utils/calendarDay';
import { buildMeta, parseListQuery } from '../utils/listQuery';
import { assertPatientExists, findOwnedMeasurement, parseDay } from './measurementLookups';
import type { MeasurementCodec } from './measurementCodec';
import { toMeasurementDto } from './measurementMapper';
import type { MetricDefinitionService } from './metricDefinitionService';
import { buildComparison, buildSeries, catalogRefs } from './trackingAnalytics';
import type { DatedValues } from './trackingAnalytics';

type MeasurementReaderDeps = {
  codec: MeasurementCodec;
  metrics: Pick<MetricDefinitionService, 'catalog'>;
};

type DateRange = { from?: string | undefined; to?: string | undefined };
type MeasurementPage = { items: MeasurementDto[]; meta: PaginationMeta };

const METRIC_UNKNOWN_MESSAGE = 'Esa métrica no existe.';
const NO_RECORD_MESSAGE = 'No hay registro en esa fecha.';

const dateFilter = ({ from, to }: DateRange): Record<string, unknown> => {
  const bounds: Record<string, Date> = {};
  if (from) bounds.$gte = parseDay(from);
  if (to) bounds.$lte = parseDay(to);
  return Object.keys(bounds).length > 0 ? { date: bounds } : {};
};

const createMeasurementReader = ({ codec, metrics }: MeasurementReaderDeps) => {
  const list = async (patientId: string, query: Record<string, unknown>): Promise<MeasurementPage> => {
    await assertPatientExists(patientId);
    const parsed = parseListQuery(query, { allowedSort: ['date'], allowedFilters: ['from', 'to'], defaultSort: '-date' });
    const filter = { patientId, ...dateFilter(parsed.filters) };
    const [docs, total] = await Promise.all([
      Measurement.find(filter).sort({ date: -1 }).skip(parsed.skip).limit(parsed.limit),
      Measurement.countDocuments(filter),
    ]);
    return {
      items: docs.map((doc) => toMeasurementDto(doc, codec.decrypt(doc.id, doc.data))),
      meta: buildMeta(total, parsed.page, parsed.limit),
    };
  };

  const get = async (patientId: string, measurementId: string): Promise<MeasurementDto> => {
    const doc = await findOwnedMeasurement(patientId, measurementId);
    return toMeasurementDto(doc, codec.decrypt(doc.id, doc.data));
  };

  // Decrypted values in ascending date order. With a limit, keeps the most recent records.
  const history = async (patientId: string, range: DateRange = {}, limit?: number): Promise<DatedValues[]> => {
    await assertPatientExists(patientId);
    const query = Measurement.find({ patientId, ...dateFilter(range) }).sort({ date: -1 });
    const docs = await (limit ? query.limit(limit) : query);
    return docs.reverse().map((doc) => ({ date: formatCalendarDay(doc.date), values: codec.decrypt(doc.id, doc.data) }));
  };

  // Archived custom metrics stay in the catalog on purpose: their history must remain readable.
  const fullCatalog = (): Promise<MetricCatalogDto> => metrics.catalog({ includeArchived: true });

  const series = async (patientId: string, metricKey: string, range: DateRange): Promise<SeriesDto> => {
    const ref = catalogRefs(await fullCatalog()).find((candidate) => candidate.key === metricKey);
    if (!ref) throw new AppError(METRIC_UNKNOWN_MESSAGE, 400);
    const points = buildSeries(await history(patientId, range, MAX_SERIES_POINTS), metricKey);
    return { metric: { key: ref.key, label: ref.label, unit: ref.unit }, points };
  };

  const findOnDay = async (patientId: string, day: string): Promise<DatedValues> => {
    const doc = await Measurement.findOne({ patientId, date: parseDay(day) });
    if (!doc) throw new AppError(NO_RECORD_MESSAGE, 404);
    return { date: day, values: codec.decrypt(doc.id, doc.data) };
  };

  const compare = async (patientId: string, from: string, to: string): Promise<ComparisonDto> => {
    await assertPatientExists(patientId);
    const [fromEntry, toEntry] = [await findOnDay(patientId, from), await findOnDay(patientId, to)];
    return buildComparison(fromEntry, toEntry, await fullCatalog());
  };

  return { list, get, history, series, compare };
};

type MeasurementReader = ReturnType<typeof createMeasurementReader>;

export { createMeasurementReader };
export type { DateRange, MeasurementPage, MeasurementReader };
