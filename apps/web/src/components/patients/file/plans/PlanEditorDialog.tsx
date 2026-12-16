'use client';

import type { PlanSummary } from '@app/shared';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { deferred } from '@/components/ui/deferred';
import { Dialog } from '@/components/ui/Dialog';
import { messages } from '@/lib/messages/es-MX';
import type { LoadedPlanEditorProps } from './LoadedPlanEditor';
import { PlanEditorSkeleton } from './PlanEditorSkeleton';

type PlanEditorDialogProps = {
  /** The plan being edited, or null while closed. */
  plan: PlanSummary | null;
  onClose: () => void;
  onSaved: () => void;
};

// The routine and diet editors are the heaviest piece of the record, and only editing needs them.
const editor = deferred<LoadedPlanEditorProps>(() => import('./LoadedPlanEditor').then((module) => module.LoadedPlanEditor), PlanEditorSkeleton);

const text = messages.plans.editor;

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
          <editor.Component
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

const preloadPlanEditor = editor.preload;

export { PlanEditorDialog, preloadPlanEditor };
