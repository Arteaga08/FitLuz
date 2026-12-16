'use client';

import type { PortalPlanDto } from '@app/shared';
import { FilePdfIcon } from '@/components/icons/glyphs/FilePdfIcon';
import { useState } from 'react';
import { LoadError } from '@/components/patients/LoadError';
import { DietText, RoutineText } from '@/components/patients/file/plans/PlanContent';
import { NoPlan } from '@/components/portal/records/NoPlan';
import { PageSkeleton } from '@/components/shell/PageSkeleton';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { portalApi } from '@/lib/api/portal';
import { useResource } from '@/lib/api/useResource';
import { formatCalendarDay } from '@/lib/dates/format';
import { saveFile } from '@/lib/files/saveFile';
import { messages } from '@/lib/messages/es-MX';

const text = messages.plan;

type Tab = 'diet' | 'routine';
const options = [
  { value: 'diet' as const, label: text.diet },
  { value: 'routine' as const, label: text.routine },
];

const PdfButton = () => {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  const download = async () => {
    setBusy(true);
    setFailure('');
    try {
      saveFile(await portalApi.planPdf(), text.pdfName);
    } catch {
      setFailure(text.pdfFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant="secondary" loading={busy} loadingText={text.preparingPdf} onClick={download}>
        <FilePdfIcon weight="bold" size={18} aria-hidden="true" />
        {text.pdf}
      </Button>
      {failure && <InlineError>{failure}</InlineError>}
    </div>
  );
};

// Read only: she never edits the plan.
const PlanView = ({ plan }: { plan: PortalPlanDto }) => {
  const [tab, setTab] = useState<Tab>('diet');

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{text.title}</h1>
        <p className="mt-1 text-muted">{text.period(plan.title, formatCalendarDay(plan.startDate), formatCalendarDay(plan.endDate))}</p>
      </div>
      <SegmentedControl label={text.switchLabel} options={options} value={tab} onChange={setTab} />
      <section className="rounded-panel bg-surface px-[18px] py-2">
        {tab === 'diet' ? <DietText diet={plan.diet} /> : <RoutineText routine={plan.routine} />}
      </section>
      <PdfButton />
    </div>
  );
};

const PlanPage = () => {
  const plan = useResource('portal-plan', () => portalApi.plan());

  if (plan.error) return <LoadError message={plan.error} onRetry={plan.retry} />;
  if (plan.data === undefined) return <PageSkeleton />;
  if (plan.data === null) return <NoPlan title={text.title} notice={text.none} />;
  return <PlanView plan={plan.data} />;
};

export { PlanPage };
