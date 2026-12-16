'use client';

import type { PlanDetail } from '@app/shared';
import { ClipboardTextIcon } from '@/components/icons/glyphs/ClipboardTextIcon';
import { useState } from 'react';
import { SearchBox } from '@/components/library/SearchBox';
import { TemplateResults } from '@/components/library/templates/TemplateResults';
import { useTemplateList } from '@/components/library/templates/useTemplateList';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog } from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { plansApi } from '@/lib/api/plans';
import type { TemplateItem } from '@/lib/api/templates';
import { messages } from '@/lib/messages/es-MX';

type ApplyTemplateProps = {
  planId: string;
  kind: TemplateItem['kind'];
  /** The editor has changes that the API would not know about: applying loses them. */
  dirty: boolean;
  onApplied: (plan: PlanDetail) => void;
};

const text = messages.plans.applyTemplate;
const editor = messages.plans.editor;

// The list of templates of a kind is read only when the dialog opens: the plan editor does not pay for it before.
const Picker = ({ kind, onPick }: { kind: TemplateItem['kind']; onPick: (item: TemplateItem) => void }) => {
  const list = useTemplateList(kind, 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex">
        <SearchBox label={text.search} value={list.search} onChange={list.setSearch} />
      </div>
      <TemplateResults list={list} onOpen={onPick} emptyText={text.empty} />
    </div>
  );
};

// "Aplicar plantilla": picks one and, once she confirms, the API replaces that part of the plan with a copy of it.
const ApplyTemplate = ({ planId, kind, dirty, onApplied }: ApplyTemplateProps) => {
  const notify = useToast();
  const [choosing, setChoosing] = useState(false);
  const [picked, setPicked] = useState<TemplateItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  const apply = async () => {
    if (!picked) return;
    setBusy(true);
    setFailure('');
    try {
      const plan = await plansApi.applyTemplate(planId, { kind, templateId: picked.dto.id });
      setPicked(null);
      setChoosing(false);
      notify(text.done);
      onApplied(plan);
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="secondary" onClick={() => setChoosing(true)}>
        <ClipboardTextIcon weight="bold" size={18} aria-hidden="true" />
        {kind === 'routine' ? editor.applyRoutine : editor.applyDiet}
      </Button>
      <Dialog open={choosing} onClose={() => setChoosing(false)} title={kind === 'routine' ? text.titleRoutine : text.titleDiet}>
        {choosing && (
          <Picker
            kind={kind}
            onPick={(item) => {
              setFailure('');
              setPicked(item);
            }}
          />
        )}
      </Dialog>
      <ConfirmDialog
        open={picked !== null}
        title={text.confirm.title(picked?.dto.name ?? '')}
        text={`${kind === 'routine' ? text.confirm.routine : text.confirm.diet}${dirty ? text.confirm.dirty : ''}`}
        confirm={text.confirm.confirm}
        busyText={text.confirm.busy}
        busy={busy}
        error={failure}
        onConfirm={apply}
        onClose={() => {
          setPicked(null);
          setFailure('');
        }}
      />
    </>
  );
};

export { ApplyTemplate };
