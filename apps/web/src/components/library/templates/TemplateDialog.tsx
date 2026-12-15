'use client';

import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog } from '@/components/ui/Dialog';
import type { TemplateItem } from '@/lib/api/templates';
import { messages } from '@/lib/messages/es-MX';
import type { TemplateKind } from '@/lib/plans/templateDraft';
import { TemplateForm } from './TemplateForm';

/** The template being edited, a new one of a kind, or nothing. */
type TemplateTarget = { kind: TemplateKind; item: TemplateItem | null } | null;

type TemplateDialogProps = { target: TemplateTarget; onChanged: () => void; onClose: () => void };

const text = messages.library.template;

const titleOf = ({ kind, item }: NonNullable<TemplateTarget>) => {
  if (kind === 'routine') return item ? text.editRoutine : text.newRoutine;
  return item ? text.editDiet : text.newDiet;
};

const TemplateDialog = ({ target, onChanged, onClose }: TemplateDialogProps) => {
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
      <Dialog open={target !== null} onClose={close} title={target ? titleOf(target) : ''} tall keepOnBackdrop onLeave={leave}>
        {target && (
          <TemplateForm
            // Another template, or another kind, starts from its own draft.
            key={`${target.kind}:${target.item?.dto.id ?? 'new'}`}
            kind={target.kind}
            item={target.item}
            onDirty={setDirty}
            onChanged={onChanged}
            onClose={leave ?? close}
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

export { TemplateDialog };
export type { TemplateTarget };
