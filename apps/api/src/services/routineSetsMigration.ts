import type { PlanContent } from '@app/shared';
import type { Logger } from '../config/logger';
import { Plan } from '../models/Plan';
import { RoutineTemplate } from '../models/RoutineTemplate';
import type { FieldCipher } from '../utils/fieldCipher';
import type { AuditService } from './auditService';
import { upgradeRoutine } from './legacyRoutine';
import { contentAad, createPlanCodec } from './planCodec';

type MigrationDeps = { cipher: FieldCipher; audit: AuditService; logger: Pick<Logger, 'error'> };
type Outcome = 'converted' | 'skipped' | 'failed';
type MigrationCounts = { templates: number; plans: number; skipped: number; failed: number };

const TEMPLATE_FAILED = 'Routine template could not be converted';
const PLAN_FAILED = 'Plan could not be converted';

// One-off conversion of the stored routines to the list of sets (B10c-1). Safe to run again. Each write only
// applies if the record is still the one that was read, so an edit made in the meantime is never overwritten.
// Logs carry ids only: the error and the content could leak clinical data.
const createRoutineSetsMigration = ({ cipher, audit, logger }: MigrationDeps) => {
  const codec = createPlanCodec({ cipher, logger });

  // Native collection on purpose: the new schema cannot read the old documents.
  const convertTemplates = async (): Promise<Outcome[]> => {
    const outcomes: Outcome[] = [];
    for await (const doc of RoutineTemplate.collection.find({})) {
      try {
        const { baseWeek, changed } = upgradeRoutine({ baseWeek: doc.baseWeek });
        if (!changed) {
          outcomes.push('skipped');
          continue;
        }
        const result = await RoutineTemplate.collection.updateOne({ _id: doc._id, baseWeek: doc.baseWeek }, { $set: { baseWeek } });
        outcomes.push(result.matchedCount === 1 ? 'converted' : 'failed');
      } catch {
        logger.error({ templateId: doc._id.toString() }, TEMPLATE_FAILED);
        outcomes.push('failed');
      }
    }
    return outcomes;
  };

  const convertPlan = async (planId: string, payload: string): Promise<Outcome> => {
    // Not the codec: it only accepts the new shape.
    const content = JSON.parse(cipher.decrypt(payload, contentAad(planId))) as PlanContent;
    const { baseWeek, overrides, changed } = upgradeRoutine(content.routine);
    if (!changed) return 'skipped';
    const next = codec.encrypt(planId, { ...content, routine: { baseWeek, overrides } as unknown as PlanContent['routine'] });
    // Throws if the converted content is not a valid plan, before anything is written.
    codec.decrypt(planId, next);
    const result = await Plan.updateOne({ _id: planId, content: payload }, { $set: { content: next } }, { timestamps: false });
    return result.matchedCount === 1 ? 'converted' : 'failed';
  };

  const convertPlans = async (): Promise<Outcome[]> => {
    const outcomes: Outcome[] = [];
    for await (const plan of Plan.find({}, { content: 1 }).lean().cursor()) {
      const planId = plan._id.toString();
      try {
        outcomes.push(await convertPlan(planId, plan.content));
      } catch {
        logger.error({ planId }, PLAN_FAILED);
        outcomes.push('failed');
      }
    }
    return outcomes;
  };

  const run = async (): Promise<MigrationCounts> => {
    const templates = await convertTemplates();
    const plans = await convertPlans();
    const count = (outcomes: Outcome[], wanted: Outcome) => outcomes.filter((outcome) => outcome === wanted).length;
    const counts = {
      templates: count(templates, 'converted'),
      plans: count(plans, 'converted'),
      skipped: count([...templates, ...plans], 'skipped'),
      failed: count([...templates, ...plans], 'failed'),
    };
    await audit.record({ actorType: 'system', action: 'migration.routine_sets', module: 'plans', after: counts });
    return counts;
  };

  return { run };
};

export { createRoutineSetsMigration };
export type { MigrationCounts };
