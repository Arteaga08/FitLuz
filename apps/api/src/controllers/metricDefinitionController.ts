import type { MetricDefinitionCreateInput, MetricDefinitionService, MetricDefinitionUpdateInput } from '../services/metricDefinitionService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

const createMetricDefinitionController = ({ metricDefinitionService }: { metricDefinitionService: MetricDefinitionService }) => ({
  catalog: asyncHandler(async (req, res) => {
    const { includeArchived = false } = req.query as { includeArchived?: boolean };
    sendResponse(res, { message: 'Métricas cargadas.', data: await metricDefinitionService.catalog({ includeArchived }) });
  }),
  create: asyncHandler(async (req, res) => {
    const data = await metricDefinitionService.create(req.body as MetricDefinitionCreateInput, getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Métrica creada.', data });
  }),
  update: asyncHandler(async (req, res) => {
    const data = await metricDefinitionService.update(String(req.params.id), req.body as MetricDefinitionUpdateInput, getActor(req));
    sendResponse(res, { message: 'Métrica guardada.', data });
  }),
});

export { createMetricDefinitionController };
