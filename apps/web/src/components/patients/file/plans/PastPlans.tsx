import type { PlanSummary } from '@app/shared';
import { messages } from '@/lib/messages/es-MX';
import { card, cardTitle } from '../tracking/styles';
import { PlanName } from './PlanName';

const PastPlans = ({ plans }: { plans: PlanSummary[] }) => (
  <section className={card}>
    <h3 className={cardTitle}>{messages.plans.past}</h3>
    <ul className="divide-y divide-border">
      {plans.map((plan) => (
        <li key={plan.id} className="flex py-2">
          <PlanName plan={plan} />
        </li>
      ))}
    </ul>
  </section>
);

export { PastPlans };
