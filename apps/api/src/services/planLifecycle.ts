import type { DietTemplateDto, PlanContent, PlanDetail, RoutineTemplateDto } from '@app/shared';
import { Plan } from '../models/Plan';
import { AppError } from '../utils/AppError';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import type { Actor } from '../utils/requestActor';
import type { PlanCodec } from './planCodec';
import { assertPlanRange, parsePlanDay } from './planContent';
import type { PlanService } from './planService';

type PlanLifecycleDeps = {
  plans: Pick<PlanService, 'findOwned' | 'assertEditable' | 'readContent' | 'toDetail' | 'insert' | 'record'>;
  codec: PlanCodec;
  routineTemplates: { getContent: (id: string) => Promise<RoutineTemplateDto> };
  dietTemplates: { getContent: (id: string) => Promise<DietTemplateDto> };
};

type DuplicateInput = { startDate: string; endDate: string; title?: string };
type ApplyTemplateInput = { kind: 'routine' | 'diet'; templateId: string };

const NOT_A_DRAFT_MESSAGE = 'Solo se puede activar un borrador.';
const RACE_MESSAGE = 'Otro plan se activó al mismo tiempo; intenta de nuevo.';
const ALREADY_ARCHIVED_MESSAGE = 'Este plan ya está archivado.';

const createPlanLifecycle = ({ plans, codec, routineTemplates, dietTemplates }: PlanLifecycleDeps) => {
  // Puts the plan we archived back, unless another request already took the active slot (then it stays archived).
  const restore = async (previousId: string | undefined): Promise<void> => {
    if (!previousId) return;
    try {
      await Plan.updateOne({ _id: previousId, status: 'archived' }, { status: 'active' });
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }
  };

  // Two steps (archive the active plan, activate this one): the partial unique index guarantees a single active plan,
  // and a failure in the second step puts the first one back.
  const activate = async (id: string, actor: Actor): Promise<PlanDetail> => {
    const doc = await plans.findOwned(id);
    if (doc.status !== 'draft') throw new AppError(NOT_A_DRAFT_MESSAGE, 409);
    const previous = await Plan.findOneAndUpdate({ patientId: doc.patientId, status: 'active' }, { status: 'archived' });
    const previousId = previous?.id as string | undefined;
    let activated;
    try {
      activated = await Plan.findOneAndUpdate({ _id: doc._id, status: 'draft' }, { status: 'active' }, { returnDocument: 'after' });
    } catch (error) {
      await restore(previousId);
      if (isDuplicateKeyError(error)) throw new AppError(RACE_MESSAGE, 409);
      throw error;
    }
    if (!activated) {
      await restore(previousId);
      throw new AppError(NOT_A_DRAFT_MESSAGE, 409);
    }
    await plans.record(actor, 'activated', activated.id, {
      patientId: activated.patientId.toString(),
      ...(previousId ? { archivedPlanId: previousId } : {}),
    });
    return plans.toDetail(activated);
  };

  const archive = async (id: string, actor: Actor): Promise<PlanDetail> => {
    const doc = await plans.findOwned(id);
    if (doc.status === 'archived') throw new AppError(ALREADY_ARCHIVED_MESSAGE, 409);
    const archived = await Plan.findOneAndUpdate({ _id: doc._id, status: { $in: ['draft', 'active'] } }, { status: 'archived' }, { returnDocument: 'after' });
    if (!archived) throw new AppError(ALREADY_ARCHIVED_MESSAGE, 409);
    await plans.record(actor, 'archived', archived.id, { patientId: archived.patientId.toString() });
    return plans.toDetail(archived);
  };

  // Base week and diet only: the exceptions belong to the dates of the original plan.
  const duplicate = async (id: string, input: DuplicateInput, actor: Actor): Promise<PlanDetail> => {
    const source = await plans.findOwned(id);
    const startDate = parsePlanDay(input.startDate);
    const endDate = parsePlanDay(input.endDate);
    assertPlanRange(startDate, endDate);
    const { routine, diet } = plans.readContent(source);
    const content: PlanContent = structuredClone({ routine: { baseWeek: routine.baseWeek, overrides: [] }, diet });
    const patientId = source.patientId.toString();
    const copy = await plans.insert(patientId, { title: input.title ?? source.title, startDate, endDate, copiedFromPlanId: source.id }, content);
    await plans.record(actor, 'duplicated', copy.id, { patientId, sourcePlanId: source.id });
    return plans.toDetail(copy, content);
  };

  // Replaces the whole section with a copy of the template; a routine also clears the exceptions.
  const applyTemplate = async (id: string, input: ApplyTemplateInput, actor: Actor): Promise<PlanDetail> => {
    const doc = await plans.findOwned(id);
    plans.assertEditable(doc);
    const current = plans.readContent(doc);
    let content: PlanContent;
    if (input.kind === 'routine') {
      const template = await routineTemplates.getContent(input.templateId);
      content = structuredClone({ routine: { baseWeek: template.baseWeek, overrides: [] }, diet: current.diet });
      doc.set('templateRefs.routineTemplateId', template.id);
    } else {
      const template = await dietTemplates.getContent(input.templateId);
      content = structuredClone({ routine: current.routine, diet: { days: template.days, notes: template.notes } });
      doc.set('templateRefs.dietTemplateId', template.id);
    }
    doc.content = codec.encrypt(doc.id, content);
    await doc.save();
    await plans.record(actor, 'template_applied', doc.id, { kind: input.kind, templateId: input.templateId.toLowerCase() });
    return plans.toDetail(doc, content);
  };

  return { activate, archive, duplicate, applyTemplate };
};

type PlanLifecycle = ReturnType<typeof createPlanLifecycle>;

export { createPlanLifecycle };
export type { ApplyTemplateInput, DuplicateInput, PlanLifecycle };
