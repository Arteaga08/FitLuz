'use client';

import type { PlanDetail, PlanSummary } from '@app/shared';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { plansApi } from '@/lib/api/plans';
import { addMonths, toIso } from '@/lib/dates/calendar';
import { PLAN_TITLE_MAX } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';
import { defaultPlanForm, lastDay, validatePlanForm, type PlanForm as Values, type PlanFormErrors } from '@/lib/plans/planForm';

type PlanFormProps = {
  patientId: string;
  /** The plan being copied, or null for an empty one. */
  source: PlanSummary | null;
  onCancel: () => void;
  onCreated: (plan: PlanDetail) => void;
};

const text = messages.plans.form;

// A new plan and a copy ask for the same: a name and the dates.
const PlanForm = ({ patientId, source, onCancel, onCreated }: PlanFormProps) => {
  const today = toIso(new Date());
  const [values, setValues] = useState(() => defaultPlanForm(today, source?.title));
  const [errors, setErrors] = useState<PlanFormErrors>({});
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const notify = useToast();
  useDialogLock(saving);

  const set = (field: keyof Values, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    // The end depends on the start, so either date clears its message.
    setErrors((current) => ({ ...current, [field === 'startDate' ? 'endDate' : field]: undefined }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validatePlanForm(values);
    setErrors(found);
    setFailure('');
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      const input = { ...values, title: values.title.trim() };
      const created = await (source ? plansApi.duplicate(source.id, input) : plansApi.create(patientId, input));
      notify(text.done);
      onCreated(created);
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  // Plans from last year up to two years ahead.
  const earliest = addMonths(today, -12);

  return (
    <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-4">
      {source && <p className="text-[0.8125rem] text-muted">{text.copies(source.title)}</p>}
      <TextField
        label={text.name}
        placeholder={text.namePlaceholder}
        maxLength={PLAN_TITLE_MAX}
        autoComplete="off"
        value={values.title}
        error={errors.title}
        onChange={(event) => set('title', event.target.value)}
      />
      <div className="grid grid-cols-2 items-start gap-3">
        <DatePicker
          label={text.start}
          compact
          value={values.startDate}
          min={earliest}
          max={addMonths(today, 24)}
          onChange={(value) => set('startDate', value)}
        />
        <DatePicker
          label={text.end}
          compact
          value={values.endDate}
          min={values.startDate}
          max={lastDay(values.startDate)}
          error={errors.endDate}
          onChange={(value) => set('endDate', value)}
        />
      </div>
      {failure && <InlineError>{failure}</InlineError>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={saving} onClick={onCancel}>
          {messages.common.cancel}
        </Button>
        <Button type="submit" loading={saving} loadingText={text.creating}>
          {text.create}
        </Button>
      </div>
    </form>
  );
};

export { PlanForm };
