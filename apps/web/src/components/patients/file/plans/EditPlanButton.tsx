import type { PlanSummary } from '@app/shared';
import { PencilSimpleIcon } from '@/components/icons/glyphs/PencilSimpleIcon';
import type { ButtonVariant } from '@/components/ui/Button';
import { messages } from '@/lib/messages/es-MX';
import { CardAction } from './CardAction';

type EditPlanButtonProps = { plan: PlanSummary; variant?: ButtonVariant; onClick: () => void };

const EditPlanButton = ({ plan, variant = 'secondary', onClick }: EditPlanButtonProps) => (
  <CardAction
    icon={PencilSimpleIcon}
    label={messages.plans.edit}
    name={messages.plans.editNamed(plan.title)}
    variant={variant}
    onClick={onClick}
  />
);

export { EditPlanButton };
