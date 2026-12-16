'use client';

import { TrashIcon } from '@/components/icons/glyphs/TrashIcon';
import { useState, type FormEvent } from 'react';
import { DietEditor } from '@/components/plans/DietEditor';
import { RoutineEditor } from '@/components/plans/RoutineEditor';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/ToastProvider';
import { ApiError, toErrorMessage } from '@/lib/api/client';
import { exercisesApi } from '@/lib/api/exercises';
import { dietTemplatesApi, removeTemplate, routineTemplatesApi, type TemplateItem } from '@/lib/api/templates';
import { useResource } from '@/lib/api/useResource';
import { TEMPLATE_NAME_MAX } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';
import type { DietDraft } from '@/lib/plans/dietDraft';
import { findDietProblem, type DietProblem } from '@/lib/plans/dietProblem';
import type { RoutineDraft } from '@/lib/plans/routineDraft';
import {
  emptyDietTemplate,
  emptyRoutineTemplate,
  toDietTemplateBody,
  toDietTemplateDraft,
  toRoutineTemplateBody,
  toRoutineTemplateDraft,
  type TemplateKind,
} from '@/lib/plans/templateDraft';

type TemplateFormProps = {
  kind: TemplateKind;
  /** The one being edited, or null for a new one. */
  item: TemplateItem | null;
  onDirty: (dirty: boolean) => void;
  onChanged: () => void;
  onClose: () => void;
};

type Draft = { name: string; routine: RoutineDraft; diet: DietDraft };

const text = messages.library.template;

const initialDraft = (item: TemplateItem | null): Draft => {
  const blank = { routine: emptyRoutineTemplate().routine, diet: emptyDietTemplate().diet };
  if (!item) return { name: '', ...blank };
  if (item.kind === 'routine') return { ...blank, name: item.dto.name, routine: toRoutineTemplateDraft(item.dto).routine };
  return { ...blank, name: item.dto.name, diet: toDietTemplateDraft(item.dto).diet };
};

// What would be sent: the same text for the draft and for what was loaded, so it says whether anything changed.
const bodyOf = (kind: TemplateKind, { name, routine, diet }: Draft) =>
  kind === 'routine' ? toRoutineTemplateBody({ name, routine }) : toDietTemplateBody({ name, diet });

const TemplateForm = ({ kind, item, onDirty, onChanged, onClose }: TemplateFormProps) => {
  const notify = useToast();
  const [draft, setDraft] = useState(() => initialDraft(item));
  const [saved] = useState(() => JSON.stringify(bodyOf(kind, initialDraft(item))));
  const [nameError, setNameError] = useState('');
  const [problem, setProblem] = useState<DietProblem | null>(null);
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeFailure, setRemoveFailure] = useState('');
  // Only to mark what is archived: without it the template edits the same.
  const library = useResource('exercises', exercisesApi.all);
  const archivedIds = new Set(library.data?.filter((exercise) => !exercise.active).map((exercise) => exercise.id));
  useDialogLock(saving || removing);

  const change = (changes: Partial<Draft>) => {
    const next = { ...draft, ...changes };
    setDraft(next);
    setFailure('');
    onDirty(JSON.stringify(bodyOf(kind, next)) !== saved);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFailure('');
    const missing = draft.name.trim() === '';
    setNameError(missing ? text.missingName : '');
    if (missing) return;
    const inDiet = kind === 'diet' ? findDietProblem(draft.diet) : null;
    setProblem(inDiet);
    if (inDiet) return;

    setSaving(true);
    try {
      if (kind === 'routine') {
        const body = toRoutineTemplateBody(draft);
        await (item ? routineTemplatesApi.update(item.dto.id, body) : routineTemplatesApi.create(body));
      } else {
        const body = toDietTemplateBody(draft);
        await (item ? dietTemplatesApi.update(item.dto.id, body) : dietTemplatesApi.create(body));
      }
    } catch (error) {
      // The only conflict is a repeated name.
      if (error instanceof ApiError && error.status === 409) setNameError(error.message);
      else setFailure(toErrorMessage(error));
      setSaving(false);
      return;
    }
    notify(text.saved);
    onChanged();
    onClose();
  };

  const remove = async () => {
    if (!item) return;
    setRemoving(true);
    setRemoveFailure('');
    try {
      await removeTemplate(item);
      notify(text.confirmRemove.done);
      onChanged();
      onClose();
    } catch (error) {
      setRemoveFailure(toErrorMessage(error));
      setRemoving(false);
    }
  };

  return (
    <form
      method="post"
      noValidate
      onSubmit={submit}
      // Enter in a field must not save and close the whole template.
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault();
      }}
      className="flex flex-col gap-4"
    >
      <TextField
        label={text.name}
        placeholder={text.namePlaceholder}
        maxLength={TEMPLATE_NAME_MAX}
        autoComplete="off"
        value={draft.name}
        error={nameError}
        onChange={(event) => {
          setNameError('');
          change({ name: event.target.value });
        }}
      />
      {kind === 'routine' ? (
        <RoutineEditor value={draft.routine} archivedIds={archivedIds} onChange={(routine) => change({ routine })} />
      ) : (
        <DietEditor
          value={draft.diet}
          problem={problem}
          onChange={(diet) => {
            setProblem(null);
            change({ diet });
          }}
        />
      )}
      {/* Stays at the bottom of the box, however long the day is. */}
      <div className="sticky -bottom-5 z-[5] -mx-5 -mb-5 flex flex-col gap-2 bg-surface px-5 pt-3 pb-5">
        {failure && <InlineError>{failure}</InlineError>}
        <div className="flex flex-wrap justify-end gap-2">
          {item && (
            <div className="mr-auto">
              <Button variant="danger" disabled={saving} onClick={() => setAsking(true)}>
                <TrashIcon weight="bold" size={18} aria-hidden="true" />
                {text.remove}
              </Button>
            </div>
          )}
          <Button variant="secondary" disabled={saving} onClick={onClose}>
            {messages.common.cancel}
          </Button>
          <Button type="submit" loading={saving} loadingText={text.saving}>
            {text.save}
          </Button>
        </div>
      </div>
      {item && (
        <ConfirmDialog
          open={asking}
          title={text.confirmRemove.title(item.dto.name)}
          text={text.confirmRemove.text}
          confirm={text.confirmRemove.confirm}
          busyText={text.confirmRemove.busy}
          busy={removing}
          error={removeFailure}
          variant="danger"
          onConfirm={remove}
          onClose={() => {
            setAsking(false);
            setRemoveFailure('');
          }}
        />
      )}
    </form>
  );
};

export { TemplateForm };
