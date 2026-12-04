import type { MeasurementService } from '../services/measurementService';
import type { MeasurementCreateInput, MeasurementUpdateInput } from '../services/measurementValues';
import type { TrackingReportService } from '../services/trackingReportService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendCsv } from '../utils/sendCsv';
import { sendResponse } from '../utils/sendResponse';

type MeasurementControllerDeps = { measurementService: MeasurementService; trackingReportService: TrackingReportService };
type RangeQuery = { from?: string; to?: string };

const createMeasurementController = ({ measurementService, trackingReportService }: MeasurementControllerDeps) => ({
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await measurementService.list(String(req.params.id), req.query as Record<string, unknown>);
    sendResponse(res, { message: 'Registros cargados.', data: items, meta });
  }),
  create: asyncHandler(async (req, res) => {
    const data = await measurementService.create(String(req.params.id), req.body as MeasurementCreateInput, getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Registro guardado.', data });
  }),
  get: asyncHandler(async (req, res) => {
    const data = await measurementService.get(String(req.params.id), String(req.params.measurementId));
    sendResponse(res, { message: 'Registro cargado.', data });
  }),
  update: asyncHandler(async (req, res) => {
    const { id, measurementId } = req.params;
    const data = await measurementService.update(String(id), String(measurementId), req.body as MeasurementUpdateInput, getActor(req));
    sendResponse(res, { message: 'Registro guardado.', data });
  }),
  remove: asyncHandler(async (req, res) => {
    await measurementService.remove(String(req.params.id), String(req.params.measurementId), getActor(req));
    sendResponse(res, { message: 'Registro eliminado.' });
  }),
  series: asyncHandler(async (req, res) => {
    const { metric, ...range } = req.query as RangeQuery & { metric: string };
    sendResponse(res, { message: 'Gráfica cargada.', data: await measurementService.series(String(req.params.id), metric, range) });
  }),
  compare: asyncHandler(async (req, res) => {
    const { from, to } = req.query as { from: string; to: string };
    sendResponse(res, { message: 'Comparación lista.', data: await measurementService.compare(String(req.params.id), from, to) });
  }),
  exportCsv: asyncHandler(async (req, res) => {
    const { csv, filename } = await trackingReportService.exportCsv(String(req.params.id), getActor(req));
    sendCsv(res, filename, csv);
  }),
});

export { createMeasurementController };
