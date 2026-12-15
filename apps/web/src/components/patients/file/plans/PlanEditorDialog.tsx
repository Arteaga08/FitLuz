'use client';

import type { PlanSummary } from '@app/shared';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { plansApi } from '@/lib/api/plans';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { LoadError } from '../../LoadError';
import { PlanEditor } from './PlanEditor';

type PlanEditorDialogProps = {
  /** The plan being edited, or null while closed. */
  plan: PlanSummary | null;
  onClose: () => void;
  onSaved: () => void;
};

type LoadedEditorProps = Omit<Parameters<typeof PlanEditor>[0], 'plan' | 'onReplaced'> & { planId: string };

const text = messages.plans.editor;

const LoadedEditor = ({ planId, ...props }: LoadedEditorProps) => {
  const plan = useResource(planId, () => plansApi.get(planId));
  // A new number remounts the editor, so it starts again from the plan the API gave back.
  const [generation, setGeneration] = useState(0);

  if (plan.data) {
    return (
      <PlanEditor
        key={generation}
        {...props}
        plan={plan.data}
        onReplaced={(replaced) => {
          plan.setData(replaced);
          props.onDirty(false);
          setGeneration((value) => value + 1);
        }}
      />
    );
  }
  if (plan.error) return <LoadError message={plan.error} onRetry={plan.retry} />;
  return (
    <div aria-busy="true" aria-label={text.loading} className="flex flex-col gap-3">
      <Skeleton className="h-11" />
      <Skeleton className="h-11" />
      <Skeleton className="h-40" />
    </div>
  );
};

const PlanEditorDialog = ({ plan, onClose, onSaved }: PlanEditorDialogProps) => {
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);

  const close = () => {
    setDirty(false);
    setAsking(false);
    onClose();
  };
  const leave = dirty ? () => setAsking(true) : undefined;

  return (
    <>
      <Dialog
        open={plan !== null}
        onClose={close}
        title={text.title}
        tall
        keepOnBackdrop
        onLeave={leave}
        header={plan && <p className="text-[0.8125rem] text-muted">{plan.status === 'active' ? text.activeHint : text.draftHint}</p>}
      >
        {plan && (
          <LoadedEditor
            key={plan.id}
            planId={plan.id}
            onDirty={setDirty}
            onCancel={leave ?? close}
            onSaved={() => {
              close();
              onSaved();
            }}
          />
        )}
      </Dialog>
      <ConfirmDialog
        open={asking}
        title={text.discard.title}
        text={text.discard.text}
        confirm={text.discard.confirm}
        busyText=""
        busy={false}
        error=""
        variant="danger"
        onConfirm={close}
        onClose={() => setAsking(false)}
      />
    </>
  );
};

export { PlanEditorDialog };
