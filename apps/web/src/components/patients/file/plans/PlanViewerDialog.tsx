'use client';

import type { PatientDetail, PlanDetail, PlanSummary } from '@app/shared';
import { CopyIcon } from '@/components/icons/glyphs/CopyIcon';
import { FilePdfIcon } from '@/components/icons/glyphs/FilePdfIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { InlineError } from '@/components/ui/InlineError';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { plansApi } from '@/lib/api/plans';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { LoadError } from '../../LoadError';
import { DietText, RoutineText } from './PlanContent';
import { planRange } from './planRange';
import { usePlanFile } from './usePlanFile';

type ViewerProps = {
  plan: PlanSummary;
  patient: PatientDetail;
  onDuplicate: (plan: PlanSummary) => void;
};

const text = messages.plans;
const sections = [
  { value: 'routine', label: text.editor.routine },
  { value: 'diet', label: text.editor.diet },
] as const;

const Content = ({ plan }: { plan: PlanDetail }) => {
  const [section, setSection] = useState<'routine' | 'diet'>('routine');

  return (
    <>
      <div className="self-start">
        <SegmentedControl label={text.editor.sections} options={sections} value={section} onChange={setSection} />
      </div>
      {section === 'routine' ? <RoutineText routine={plan.routine} /> : <DietText diet={plan.diet} />}
    </>
  );
};

const Viewer = ({ plan, patient, onDuplicate }: ViewerProps) => {
  const detail = useResource(plan.id, () => plansApi.get(plan.id));
  const file = usePlanFile(plan, patient);

  return (
    <div className="flex flex-col gap-4">
      {detail.data ? (
        <Content plan={detail.data} />
      ) : detail.error ? (
        <LoadError message={detail.error} onRetry={detail.retry} />
      ) : (
        <div aria-busy="true" aria-label={text.editor.loading} className="flex flex-col gap-3">
          <Skeleton className="h-11" />
          <Skeleton className="h-40" />
        </div>
      )}
      <div className="sticky -bottom-5 z-[5] -mx-5 -mb-5 flex flex-col gap-2 bg-surface px-5 pt-3 pb-5">
        {file.failure && <InlineError>{file.failure}</InlineError>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => onDuplicate(plan)}>
            <CopyIcon weight="bold" size={18} aria-hidden="true" />
            {text.viewer.duplicate}
          </Button>
          <Button variant="secondary" loading={file.busy === 'pdf'} loadingText={messages.file.preparingPdf} onClick={file.download}>
            <FilePdfIcon weight="bold" size={18} aria-hidden="true" />
            {text.pdf}
          </Button>
        </div>
      </div>
    </div>
  );
};

type PlanViewerDialogProps = Omit<ViewerProps, 'plan'> & {
  /** The previous plan on screen, or null while closed. */
  plan: PlanSummary | null;
  onClose: () => void;
};

// Previous plans are read only.
const PlanViewerDialog = ({ plan, onClose, ...props }: PlanViewerDialogProps) => (
  <Dialog
    open={plan !== null}
    onClose={onClose}
    title={plan?.title ?? ''}
    tall
    header={plan && <p className="text-[0.8125rem] text-muted">{planRange(plan)}</p>}
  >
    {plan && <Viewer key={plan.id} plan={plan} {...props} />}
  </Dialog>
);

export { PlanViewerDialog };
