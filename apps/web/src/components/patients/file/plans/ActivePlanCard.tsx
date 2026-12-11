import type { PlanSummary } from '@app/shared';
import { Chip } from '@/components/ui/Chip';
import { messages } from '@/lib/messages/es-MX';
import { card } from '../tracking/styles';
import { EditPlanButton } from './EditPlanButton';
import { PlanName } from './PlanName';

const text = messages.plans;

type ActivePlanCardProps = { plan: PlanSummary | undefined; onEdit: (plan: PlanSummary) => void };

const ActivePlanCard = ({ plan, onEdit }: ActivePlanCardProps) =>
  plan ? (
    <section className={`${card} flex items-center gap-2`}>
      <PlanName plan={plan}>
        <Chip tone={plan.isExpired ? 'warn' : 'ok'}>{plan.isExpired ? text.expired : text.active}</Chip>
      </PlanName>
      <EditPlanButton plan={plan} onClick={() => onEdit(plan)} />
    </section>
  ) : (
    <p className={`${card} text-muted`}>{text.noActive}</p>
  );

export { ActivePlanCard };
