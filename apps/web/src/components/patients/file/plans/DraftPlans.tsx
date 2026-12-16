import type { PlanSummary } from '@app/shared';
import { TrashIcon } from '@/components/icons/glyphs/TrashIcon';
import { Button } from '@/components/ui/Button';
import { messages } from '@/lib/messages/es-MX';
import { card, cardTitle } from '../tracking/styles';
import { EditPlanButton } from './EditPlanButton';
import { PlanName } from './PlanName';

type DraftPlansProps = {
  plans: PlanSummary[];
  onEdit: (plan: PlanSummary) => void;
  onActivate: (plan: PlanSummary) => void;
  onRemove: (plan: PlanSummary) => void;
};

const text = messages.plans;

const DraftPlans = ({ plans, onEdit, onActivate, onRemove }: DraftPlansProps) => (
  <section className={card}>
    <h3 className={cardTitle}>{text.drafts}</h3>
    <ul className="divide-y divide-border">
      {plans.map((plan) => (
        <li key={plan.id} className="flex items-center gap-2 py-2 @max-[620px]:gap-1">
          <PlanName plan={plan} />
          <Button
            variant="secondary"
            aria-label={text.activateNamed(plan.title)}
            onClick={() => onActivate(plan)}
            className="shrink-0 @max-[620px]:px-3"
          >
            {text.activate}
          </Button>
          <EditPlanButton plan={plan} variant="ghost" onClick={() => onEdit(plan)} />
          <button
            type="button"
            aria-label={text.removeNamed(plan.title)}
            onClick={() => onRemove(plan)}
            className="grid size-11 shrink-0 place-items-center rounded-control hover:bg-surface"
          >
            <TrashIcon weight="bold" size={18} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  </section>
);

export { DraftPlans };
