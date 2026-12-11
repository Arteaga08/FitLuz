import type { PlanSummary } from '@app/shared';
import { PencilSimpleIcon } from '@phosphor-icons/react/ssr';
import { Button, type ButtonVariant } from '@/components/ui/Button';
import { messages } from '@/lib/messages/es-MX';

type EditPlanButtonProps = { plan: PlanSummary; variant?: ButtonVariant; onClick: () => void };

// In a narrow card only the icon stays, so the actions keep their place beside the text.
const EditPlanButton = ({ plan, variant = 'secondary', onClick }: EditPlanButtonProps) => (
  <Button
    variant={variant}
    aria-label={messages.plans.editNamed(plan.title)}
    onClick={onClick}
    className="shrink-0 @max-[620px]:w-11 @max-[620px]:px-0"
  >
    <PencilSimpleIcon weight="bold" size={18} aria-hidden="true" />
    <span className="@max-[620px]:hidden">{messages.plans.edit}</span>
  </Button>
);

export { EditPlanButton };
