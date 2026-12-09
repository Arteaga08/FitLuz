import type { PortalPlanDto } from '@app/shared';
import { Plan } from '../models/Plan';
import { AppError } from '../utils/AppError';
import type { PlanService } from './planService';
import { toPortalPlan } from './portalPlanMapper';

type PortalPlanDeps = { plans: Pick<PlanService, 'readContent'> };

const NO_PLAN_MESSAGE = 'Todavía no tienes un plan activo.';

// "Mi plan": the patient's own active plan, read only.
const createPortalPlanService = ({ plans }: PortalPlanDeps) => {
  const findActive = async (patientId: string) => {
    const plan = await Plan.findOne({ patientId, status: 'active' });
    if (!plan) throw new AppError(NO_PLAN_MESSAGE, 404);
    return plan;
  };

  const getPlan = async (patientId: string): Promise<PortalPlanDto> => {
    const plan = await findActive(patientId);
    return toPortalPlan(plan, plans.readContent(plan));
  };

  const activePlanId = async (patientId: string): Promise<string> => (await findActive(patientId)).id;

  return { getPlan, activePlanId };
};

type PortalPlanService = ReturnType<typeof createPortalPlanService>;

export { createPortalPlanService };
export type { PortalPlanService };
