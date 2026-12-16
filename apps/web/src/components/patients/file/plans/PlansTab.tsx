'use client';

import type { PatientDetail, PlanSummary } from '@app/shared';
import { ClipboardTextIcon } from '@/components/icons/glyphs/ClipboardTextIcon';
import { CopyIcon } from '@/components/icons/glyphs/CopyIcon';
import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { plansApi } from '@/lib/api/plans';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { LoadError } from '../../LoadError';
import { ActivePlanCard } from './ActivePlanCard';
import { DraftPlans } from './DraftPlans';
import { PastPlans } from './PastPlans';
import { PlanConfirm, type PlanQuestion } from './PlanConfirm';
import { preloadWhenIdle } from '@/components/ui/deferred';
import { PlanEditorDialog, preloadPlanEditor } from './PlanEditorDialog';
import { PlanForm } from './PlanForm';
import { PlanViewerDialog } from './PlanViewerDialog';

const text = messages.plans;

/** What the form is for: an empty plan, a copy of one, or closed. */
type Creating = PlanSummary | 'new' | null;

const PlansTab = ({ patient }: { patient: PatientDetail }) => {
  const [version, setVersion] = useState(0);
  const plans = useResource(patient.id, () => plansApi.list(patient.id), String(version));
  const [creating, setCreating] = useState<Creating>(null);
  const [question, setQuestion] = useState<PlanQuestion | null>(null);
  const [editing, setEditing] = useState<PlanSummary | null>(null);
  const [viewing, setViewing] = useState<PlanSummary | null>(null);
  const reload = () => setVersion((value) => value + 1);
  const { data, error } = plans;
  useEffect(() => preloadWhenIdle(preloadPlanEditor), []);

  if (!data) {
    return error ? (
      <LoadError message={error} onRetry={plans.retry} />
    ) : (
      <div aria-busy="true" aria-label={text.loading} className="flex flex-col gap-3">
        <Skeleton className="h-11" />
        <Skeleton className="h-24" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  const active = data.find((plan) => plan.status === 'active');
  const drafts = data.filter((plan) => plan.status === 'draft');
  const past = data.filter((plan) => plan.status === 'archived');
  const latest = active ?? past[0] ?? drafts[0];
  const source = creating === 'new' ? null : creating;

  return (
    <div className="flex flex-col gap-3">
      {/* Saved, but the list could not be read again: say so instead of showing it as current. */}
      {error && <LoadError message={error} onRetry={plans.retry} />}
      {latest ? (
        <>
          <div className="flex flex-wrap justify-between gap-2">
            <Button onClick={() => setCreating('new')}>
              <PlusIcon weight="bold" size={18} aria-hidden="true" />
              {text.new}
            </Button>
            <Button variant="secondary" onClick={() => setCreating(latest)}>
              <CopyIcon weight="bold" size={18} aria-hidden="true" />
              {text.duplicateLast}
            </Button>
          </div>
          {/* The cards measure themselves to shorten their buttons. */}
          <div className="@container flex flex-col gap-3">
            <ActivePlanCard plan={active} patient={patient} onEdit={setEditing} />
            {drafts.length > 0 && (
              <DraftPlans
                plans={drafts}
                onEdit={setEditing}
                onActivate={(plan) => setQuestion({ kind: 'activate', plan })}
                onRemove={(plan) => setQuestion({ kind: 'remove', plan })}
              />
            )}
            {past.length > 0 && <PastPlans plans={past} onView={setViewing} />}
          </div>
        </>
      ) : (
        <EmptyState
          icon={ClipboardTextIcon}
          text={text.empty}
          action={{ label: messages.common.createFirst, onClick: () => setCreating('new') }}
        />
      )}
      <Dialog
        open={creating !== null}
        onClose={() => setCreating(null)}
        title={source ? text.form.duplicateTitle : text.form.newTitle}
        keepOnBackdrop
      >
        <PlanForm
          key={source?.id ?? 'new'}
          patientId={patient.id}
          source={source}
          onCancel={() => setCreating(null)}
          onCreated={(plan) => {
            setCreating(null);
            setEditing(plan);
            reload();
          }}
        />
      </Dialog>
      <PlanViewerDialog
        plan={viewing}
        patient={patient}
        onClose={() => setViewing(null)}
        onDuplicate={(plan) => {
          setViewing(null);
          setCreating(plan);
        }}
      />
      <PlanEditorDialog plan={editing} onClose={() => setEditing(null)} onSaved={reload} />
      <PlanConfirm question={question} current={active} onClose={() => setQuestion(null)} onSettled={reload} />
    </div>
  );
};

export { PlansTab };
