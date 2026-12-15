'use client';

import type { PlanDetail } from '@app/shared';
import { useState, type FormEvent } from 'react';
import { ApplyTemplate } from './ApplyTemplate';
import { DietEditor } from '@/components/plans/DietEditor';
import { RoutineEditor } from '@/components/plans/RoutineEditor';
import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { exercisesApi } from '@/lib/api/exercises';
import { plansApi } from '@/lib/api/plans';
import { useResource } from '@/lib/api/useResource';
import { addMonths, toIso } from '@/lib/dates/calendar';
import { PLAN_TITLE_MAX } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';
import { findDietProblem, type DietProblem } from '@/lib/plans/dietProblem';
import { toPlanChanges, toPlanDraft, type PlanDraft } from '@/lib/plans/planDraft';
import { lastDay, validatePlanForm, type PlanFormErrors } from '@/lib/plans/planForm';

type PlanEditorProps = {
  plan: PlanDetail;
  onDirty: (dirty: boolean) => void;
  onCancel: () => void;
  onSaved: () => void;
  /** The API replaced a part of the plan with a template: the editor starts again from what it saved. */
  onReplaced: (plan: PlanDetail) => void;
};

type Section = 'routine' | 'diet';

const text = messages.plans.editor;
const form = messages.plans.form;
const sections = [
  { value: 'routine', label: text.routine },
  { value: 'diet', label: text.diet },
] as const;

const snapshot = (draft: PlanDraft) => JSON.stringify(toPlanChanges(draft));

const PlanEditor = ({ plan, onDirty, onCancel, onSaved, onReplaced }: PlanEditorProps) => {
  const [draft, setDraft] = useState(() => toPlanDraft(plan));
  const [saved] = useState(() => snapshot(toPlanDraft(plan)));
  const [section, setSection] = useState<Section>('routine');
  const [errors, setErrors] = useState<PlanFormErrors>({});
  const [problem, setProblem] = useState<DietProblem | null>(null);
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  // Only to mark what is archived: without it the plan edits the same.
  const library = useResource('exercises', exercisesApi.all);
  const archivedIds = new Set(library.data?.filter((item) => !item.active).map((item) => item.id));
  const notify = useToast();
  useDialogLock(saving);

  const change = (changes: Partial<PlanDraft>) => {
    const next = { ...draft, ...changes };
    setDraft(next);
    setFailure('');
    onDirty(snapshot(next) !== saved);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validatePlanForm(draft);
    setErrors(found);
    setFailure('');
    if (Object.keys(found).length > 0) {
      // The name and the dates are at the top, out of sight after a long routine.
      (event.currentTarget as HTMLElement).scrollIntoView?.({ block: 'start' });
      return;
    }
    const inDiet = findDietProblem(draft.diet);
    setProblem(inDiet);
    if (inDiet) {
      setSection('diet');
      return;
    }
    setSaving(true);
    try {
      await plansApi.update(plan.id, toPlanChanges(draft));
      notify(text.saved);
      onSaved();
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const today = toIso(new Date());
  // A plan from long ago keeps its own start within reach.
  const earliest = [addMonths(today, -12), plan.startDate].sort()[0]!;

  return (
    <form
      method="post"
      noValidate
      onSubmit={submit}
      // Enter in a field must not save and close the whole plan.
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault();
      }}
      className="flex flex-col gap-4"
    >
      <TextField
        label={form.name}
        placeholder={form.namePlaceholder}
        maxLength={PLAN_TITLE_MAX}
        autoComplete="off"
        value={draft.title}
        error={errors.title}
        onChange={(event) => {
          setErrors((current) => ({ ...current, title: undefined }));
          change({ title: event.target.value });
        }}
      />
      <div className="grid grid-cols-2 items-start gap-3">
        <DatePicker
          label={form.start}
          compact
          value={draft.startDate}
          min={earliest}
          max={addMonths(today, 24)}
          onChange={(startDate) => {
            setErrors((current) => ({ ...current, endDate: undefined }));
            change({ startDate });
          }}
        />
        <DatePicker
          label={form.end}
          compact
          value={draft.endDate}
          min={draft.startDate}
          max={lastDay(draft.startDate)}
          error={errors.endDate}
          onChange={(endDate) => {
            setErrors((current) => ({ ...current, endDate: undefined }));
            change({ endDate });
          }}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl label={text.sections} options={sections} value={section} onChange={setSection} />
        <ApplyTemplate planId={plan.id} kind={section} dirty={snapshot(draft) !== saved} onApplied={onReplaced} />
      </div>
      {section === 'routine' ? (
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
          <Button variant="secondary" disabled={saving} onClick={onCancel}>
            {messages.common.cancel}
          </Button>
          <Button type="submit" loading={saving} loadingText={text.saving}>
            {text.save}
          </Button>
        </div>
      </div>
    </form>
  );
};

export { PlanEditor };
