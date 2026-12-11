import type { PlanSummary } from '@app/shared';
import { Chip } from '@/components/ui/Chip';
import { messages } from '@/lib/messages/es-MX';
import { card } from '../tracking/styles';
import { PlanName } from './PlanName';

const text = messages.plans;

const ActivePlanCard = ({ plan }: { plan: PlanSummary | undefined }) =>
  plan ? (
    <section className={`${card} flex items-center gap-2`}>
      <PlanName plan={plan}>
        <Chip tone={plan.isExpired ? 'warn' : 'ok'}>{plan.isExpired ? text.expired : text.active}</Chip>
      </PlanName>
    </section>
  ) : (
    <p className={`${card} text-muted`}>{text.noActive}</p>
  );

export { ActivePlanCard };
