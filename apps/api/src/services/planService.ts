import type { DietTemplateDto, PlanContent, PlanDetail, PlanSummary, ResolvedWeekDto, RoutineTemplateDto } from '@app/shared';
import { Types } from 'mongoose';
import { Patient } from '../models/Patient';
import { Plan } from '../models/Plan';
import { AppError } from '../utils/AppError';
import { overridesFit, resolveWeek } from '../utils/planWeeks';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';
import { assertPatientExists, patientExists } from './measurementLookups';
import type { PlanCodec } from './planCodec';
import { assertPlanRange, parsePlanDay } from './planContent';
import type { DietInput, PlanContentBuilder, RoutineInput } from './planContent';
import { toPlanDetail, toPlanSummary } from './planMapper';

type PlanServiceDeps = {
  codec: PlanCodec;
  audit: Pick<AuditService, 'record'>;
  content: Pick<PlanContentBuilder, 'buildRoutine' | 'buildDiet' | 'saveFoods'>;
  routineTemplates: { getContent: (id: string) => Promise<RoutineTemplateDto> };
  dietTemplates: { getContent: (id: string) => Promise<DietTemplateDto> };
  // Injectable so isExpired can be tested without touching the clock.
  now?: () => Date;
};

type PlanCreateInput = { title: string; startDate: string; endDate: string; routineTemplateId?: string; dietTemplateId?: string };
type PlanUpdateInput = { title?: string; startDate?: string; endDate?: string; routine?: RoutineInput; diet?: DietInput };
type NewPlanFields = {
  title: string;
  startDate: Date;
  endDate: Date;
  copiedFromPlanId?: string;
  templateRefs?: { routineTemplateId?: string; dietTemplateId?: string };
};

const PATIENT_NOT_FOUND = 'No encontramos a ese paciente.';
const NOT_FOUND_MESSAGE = 'No encontramos ese plan.';
const WEEK_NOT_FOUND_MESSAGE = 'No encontramos esa semana.';
const ARCHIVED_MESSAGE = 'Este plan está archivado; duplícalo para usarlo de nuevo.';
const OVERRIDES_OUTSIDE_MESSAGE = 'Hay excepciones fuera de las nuevas fechas; quítalas primero.';

const createPlanService = ({ codec, audit, content, routineTemplates, dietTemplates, now = () => new Date() }: PlanServiceDeps) => {
  // Only ids and field names: titles, names and content stay out of the audit log.
  const record = (actor: Actor, action: string, targetId: string, after?: unknown): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action: `plan.${action}`, module: 'plans', targetId, ip: actor.ip, after });

  // Malformed ids are the same as missing ones: 404.
  const findStored = async (id: string) => {
    const doc = Types.ObjectId.isValid(id) ? await Plan.findById(id) : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return doc;
  };

  // A plan left behind by a failed deletion cascade is as gone as its patient: it can only be erased.
  const findOwned = async (id: string) => {
    const doc = await findStored(id);
    if (!(await patientExists(doc.patientId.toString()))) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return doc;
  };

  const assertEditable = (doc: { status: string }): void => {
    if (doc.status === 'archived') throw new AppError(ARCHIVED_MESSAGE, 409);
  };

  const readContent = (doc: { id: string; content: string }): PlanContent => codec.decrypt(doc.id, doc.content);

  const toDetail = (doc: Parameters<typeof toPlanDetail>[0] & { id: string; content: string }, decoded?: PlanContent): PlanDetail =>
    toPlanDetail(doc, decoded ?? readContent(doc), now());

  // The id must exist before encrypting: the AAD binds the ciphertext to plan:<id>:content.
  const insert = async (patientId: string, fields: NewPlanFields, planContent: PlanContent) => {
    const _id = new Types.ObjectId();
    const doc = await Plan.create({ _id, patientId, ...fields, content: codec.encrypt(_id.toString(), planContent) });
    // The patient may have been deleted while we were inserting: do not leave an orphan behind.
    if (!(await Patient.exists({ _id: patientId }))) {
      await Plan.deleteOne({ _id });
      throw new AppError(PATIENT_NOT_FOUND, 404);
    }
    return doc;
  };

  const listForPatient = async (patientId: string): Promise<PlanSummary[]> => {
    await assertPatientExists(patientId);
    const rows = await Plan.find({ patientId }).select('-content').sort({ startDate: -1, _id: -1 }).lean();
    return rows.map((row) => toPlanSummary(row, now()));
  };

  const get = async (id: string): Promise<PlanDetail> => toDetail(await findOwned(id));

  // The templates are copied: from here on the plan owns its content and the template can change or disappear.
  const create = async (patientId: string, input: PlanCreateInput, actor: Actor): Promise<PlanDetail> => {
    await assertPatientExists(patientId);
    const startDate = parsePlanDay(input.startDate);
    const endDate = parsePlanDay(input.endDate);
    assertPlanRange(startDate, endDate);
    const [routine, diet] = await Promise.all([
      input.routineTemplateId ? routineTemplates.getContent(input.routineTemplateId) : null,
      input.dietTemplateId ? dietTemplates.getContent(input.dietTemplateId) : null,
    ]);
    const planContent: PlanContent = structuredClone({
      routine: { baseWeek: routine?.baseWeek ?? [], overrides: [] },
      diet: { days: diet?.days ?? [], notes: diet?.notes ?? '' },
    });
    const refs = {
      ...(routine ? { routineTemplateId: routine.id } : {}),
      ...(diet ? { dietTemplateId: diet.id } : {}),
    };
    const doc = await insert(patientId, { title: input.title, startDate, endDate, templateRefs: refs }, planContent);
    await record(actor, 'created', doc.id, { patientId, ...refs });
    return toDetail(doc, planContent);
  };

  // Each section sent replaces the stored one whole. Concurrent edits: the last one wins (single user, see TODO).
  const update = async (id: string, input: PlanUpdateInput, actor: Actor): Promise<PlanDetail> => {
    const doc = await findOwned(id);
    assertEditable(doc);
    const current = readContent(doc);
    const startDate = input.startDate ? parsePlanDay(input.startDate) : doc.startDate;
    const endDate = input.endDate ? parsePlanDay(input.endDate) : doc.endDate;
    assertPlanRange(startDate, endDate);
    const routine = input.routine ? await content.buildRoutine(input.routine) : current.routine;
    const diet = input.diet ? content.buildDiet(input.diet) : current.diet;
    if (!overridesFit(startDate, endDate, routine.overrides)) throw new AppError(OVERRIDES_OUTSIDE_MESSAGE, 400);
    const updated: PlanContent = { routine, diet };
    if (input.title !== undefined) doc.title = input.title;
    doc.startDate = startDate;
    doc.endDate = endDate;
    doc.content = codec.encrypt(doc.id, updated);
    await doc.save();
    if (input.diet) await content.saveFoods(diet, { planId: doc.id });
    const fields = (['title', 'startDate', 'endDate', 'routine', 'diet'] as const).filter((field) => input[field] !== undefined);
    await record(actor, 'updated', doc.id, { patientId: doc.patientId.toString(), fields });
    return toDetail(doc, updated);
  };

  const remove = async (id: string, actor: Actor): Promise<void> => {
    const doc = await findStored(id);
    await doc.deleteOne();
    await record(actor, 'deleted', doc.id, { patientId: doc.patientId.toString() });
  };

  const resolvePlanWeek = async (id: string, weekNumber: number): Promise<ResolvedWeekDto> => {
    const doc = await findOwned(id);
    const { routine } = readContent(doc);
    const week = resolveWeek({ startDate: doc.startDate, endDate: doc.endDate, ...routine }, weekNumber);
    if (!week) throw new AppError(WEEK_NOT_FOUND_MESSAGE, 404);
    return week;
  };

  // Cascade step for patientService.remove.
  const purgeForPatient = async (patientId: string): Promise<void> => {
    await Plan.deleteMany({ patientId });
  };

  return {
    listForPatient,
    get,
    create,
    update,
    remove,
    resolveWeek: resolvePlanWeek,
    purgeForPatient,
    findOwned,
    assertEditable,
    readContent,
    toDetail,
    insert,
    record,
  };
};

type PlanService = ReturnType<typeof createPlanService>;

export { createPlanService };
export type { NewPlanFields, PlanCreateInput, PlanService, PlanUpdateInput };
