import type { PlanSummary } from '@app/shared';
import { CaretRightIcon } from '@/components/icons/glyphs/CaretRightIcon';
import { messages } from '@/lib/messages/es-MX';
import { card, cardTitle } from '../tracking/styles';
import { PlanName } from './PlanName';
import { planRange } from './planRange';

const PastPlans = ({ plans, onView }: { plans: PlanSummary[]; onView: (plan: PlanSummary) => void }) => (
  <section className={card}>
    <h3 className={cardTitle}>{messages.plans.past}</h3>
    <ul className="divide-y divide-border">
      {plans.map((plan) => (
        <li key={plan.id}>
          <button
            type="button"
            aria-label={messages.plans.viewNamed(plan.title, planRange(plan))}
            onClick={() => onView(plan)}
            className="flex w-full items-center gap-2 rounded-control py-2 text-left hover:bg-raised"
          >
            <PlanName plan={plan} />
            <CaretRightIcon weight="bold" size={18} aria-hidden="true" className="shrink-0 text-muted" />
          </button>
        </li>
      ))}
    </ul>
  </section>
);

export { PastPlans };
