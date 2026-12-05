import type { PlanLifecycle } from '../services/planLifecycle';
import type { ApplyTemplateInput, DuplicateInput } from '../services/planLifecycle';
import type { PlanCreateInput, PlanService, PlanUpdateInput } from '../services/planService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

type PlanControllerDeps = { planService: PlanService; planLifecycle: PlanLifecycle };

const WEEK_NUMBER_PATTERN = /^\d{1,3}$/;

// Anything that is not a small whole number becomes 0: the service answers 404 for a week outside the plan.
const parseWeekNumber = (raw: unknown): number => (typeof raw === 'string' && WEEK_NUMBER_PATTERN.test(raw) ? Number(raw) : 0);

const createPlanController = ({ planService, planLifecycle }: PlanControllerDeps) => ({
  listForPatient: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Planes cargados.', data: await planService.listForPatient(String(req.params.id)) });
  }),
  create: asyncHandler(async (req, res) => {
    const data = await planService.create(String(req.params.id), req.body as PlanCreateInput, getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Plan creado.', data });
  }),
  get: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Plan cargado.', data: await planService.get(String(req.params.id)) });
  }),
  update: asyncHandler(async (req, res) => {
    const data = await planService.update(String(req.params.id), req.body as PlanUpdateInput, getActor(req));
    sendResponse(res, { message: 'Plan guardado.', data });
  }),
  remove: asyncHandler(async (req, res) => {
    await planService.remove(String(req.params.id), getActor(req));
    sendResponse(res, { message: 'Plan eliminado.' });
  }),
  week: asyncHandler(async (req, res) => {
    const data = await planService.resolveWeek(String(req.params.id), parseWeekNumber(req.params.weekNumber));
    sendResponse(res, { message: 'Semana cargada.', data });
  }),
  activate: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Plan activado.', data: await planLifecycle.activate(String(req.params.id), getActor(req)) });
  }),
  archive: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Plan archivado.', data: await planLifecycle.archive(String(req.params.id), getActor(req)) });
  }),
  duplicate: asyncHandler(async (req, res) => {
    const data = await planLifecycle.duplicate(String(req.params.id), req.body as DuplicateInput, getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Plan duplicado.', data });
  }),
  applyTemplate: asyncHandler(async (req, res) => {
    const data = await planLifecycle.applyTemplate(String(req.params.id), req.body as ApplyTemplateInput, getActor(req));
    sendResponse(res, { message: 'Plantilla aplicada.', data });
  }),
});

export { createPlanController };
