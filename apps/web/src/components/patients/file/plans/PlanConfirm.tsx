'use client';

import type { PlanSummary } from '@app/shared';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { plansApi } from '@/lib/api/plans';
import { messages } from '@/lib/messages/es-MX';

type PlanQuestion = { kind: 'activate' | 'remove'; plan: PlanSummary };

type PlanConfirmProps = {
  question: PlanQuestion | null;
  /** The plan that activating another one would archive. */
  current: PlanSummary | undefined;
  onClose: () => void;
  /** The list may be different now, whether it worked or not. */
  onSettled: () => void;
};

const text = messages.plans;

const copy = ({ kind, plan }: PlanQuestion, current: PlanSummary | undefined) =>
  kind === 'activate'
    ? {
        ...text.confirmActivate,
        title: text.confirmActivate.title(plan.title),
        text: current ? text.confirmActivate.replaces(current.title) : text.confirmActivate.first,
      }
    : { ...text.confirmRemove, title: text.confirmRemove.title(plan.title) };

const PlanConfirm = ({ question, current, onClose, onSettled }: PlanConfirmProps) => {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const notify = useToast();
  const shown = question && copy(question, current);

  const close = () => {
    setFailure('');
    onClose();
  };

  const confirm = async () => {
    if (!question || !shown) return;
    setBusy(true);
    setFailure('');
    try {
      await (question.kind === 'activate' ? plansApi.activate(question.plan.id) : plansApi.remove(question.plan.id));
      notify(shown.done);
      close();
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setBusy(false);
      onSettled();
    }
  };

  return (
    <ConfirmDialog
      open={Boolean(question)}
      title={shown?.title ?? ''}
      text={shown?.text ?? ''}
      confirm={shown?.confirm ?? ''}
      busyText={shown?.busy ?? ''}
      busy={busy}
      error={failure}
      variant={question?.kind === 'remove' ? 'danger' : 'primary'}
      onConfirm={confirm}
      onClose={close}
    />
  );
};

export { PlanConfirm };
export type { PlanQuestion };
