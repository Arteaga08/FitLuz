import type { PlanSummary } from '@app/shared';
import type { ReactNode } from 'react';
import { planRange } from './planRange';

/** `children` goes beside the title, and below it only when it does not fit. */
const PlanName = ({ plan, children }: { plan: PlanSummary; children?: ReactNode }) => (
  <span className="min-w-0 flex-1">
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <span className="font-semibold break-words">{plan.title}</span>
      {children}
    </span>
    <span className="block text-[0.8125rem] text-muted">{planRange(plan)}</span>
  </span>
);

export { PlanName };
