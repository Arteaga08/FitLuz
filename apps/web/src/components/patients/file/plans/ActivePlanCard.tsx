'use client';

import type { PatientDetail, PlanSummary } from '@app/shared';
import { FilePdfIcon } from '@/components/icons/glyphs/FilePdfIcon';
import { ShareNetworkIcon } from '@/components/icons/glyphs/ShareNetworkIcon';
import { Chip } from '@/components/ui/Chip';
import { InlineError } from '@/components/ui/InlineError';
import { messages } from '@/lib/messages/es-MX';
import { card } from '../tracking/styles';
import { CardAction } from './CardAction';
import { EditPlanButton } from './EditPlanButton';
import { PlanName } from './PlanName';
import { usePlanFile } from './usePlanFile';

const text = messages.plans;

type ActivePlanProps = { plan: PlanSummary; patient: PatientDetail; onEdit: (plan: PlanSummary) => void };

const ActivePlan = ({ plan, patient, onEdit }: ActivePlanProps) => {
  const file = usePlanFile(plan, patient);

  return (
    <section className={card}>
      <div className="flex items-center gap-2 @max-[620px]:gap-1">
        <PlanName plan={plan}>
          <Chip tone={plan.isExpired ? 'warn' : 'ok'}>{plan.isExpired ? text.expired : text.active}</Chip>
        </PlanName>
        <EditPlanButton
          plan={plan}
          onClick={() => {
            file.forget();
            onEdit(plan);
          }}
        />
        <CardAction icon={FilePdfIcon} label={text.pdf} name={text.pdfNamed(plan.title)} loading={file.busy === 'pdf'} onClick={file.download} />
        <CardAction icon={ShareNetworkIcon} label={text.share} name={text.shareNamed(plan.title)} loading={file.busy === 'share'} onClick={file.share} />
      </div>
      {file.failure && <InlineError>{file.failure}</InlineError>}
      {file.notice && (
        <p role="status" className="mt-2 text-[0.8125rem] text-muted">
          {file.notice}
        </p>
      )}
    </section>
  );
};

type ActivePlanCardProps = Omit<ActivePlanProps, 'plan'> & { plan: PlanSummary | undefined };

const ActivePlanCard = ({ plan, ...props }: ActivePlanCardProps) =>
  // Keyed, so what happened with one plan is not shown on the next.
  plan ? <ActivePlan key={plan.id} plan={plan} {...props} /> : <p className={`${card} text-muted`}>{text.noActive}</p>;

export { ActivePlanCard };
