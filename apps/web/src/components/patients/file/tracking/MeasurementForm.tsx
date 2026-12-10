'use client';

import type { MeasurementDto } from '@app/shared';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { TextArea } from '@/components/ui/TextArea';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { measurementsApi } from '@/lib/api/measurements';
import { toIso } from '@/lib/dates/calendar';
import { messages } from '@/lib/messages/es-MX';
import {
  emptyMeasurementForm,
  MIN_MEASUREMENT_DATE,
  NOTES_LIMIT,
  toChanges,
  toCreateInput,
  toMeasurementForm,
  validateMeasurement,
  type MeasurementFormErrors,
  type MeasurementFormValues,
} from '@/lib/tracking/measurementForm';
import { INPUT_METRICS } from '@/lib/tracking/metrics';
import { RemoveMeasurement } from './RemoveMeasurement';

type MeasurementFormProps = {
  patientId: string;
  /** The record being corrected, or null for a new one. */
  saved: MeasurementDto | null;
  onCancel: () => void;
  onChanged: () => void;
};

const text = messages.tracking.form;

const MeasurementForm = ({ patientId, saved, onCancel, onChanged }: MeasurementFormProps) => {
  const today = toIso(new Date());
  const [values, setValues] = useState(() => (saved ? toMeasurementForm(saved) : emptyMeasurementForm(today)));
  const [errors, setErrors] = useState<MeasurementFormErrors>({});
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const notify = useToast();
  useDialogLock(saving);

  const set = (field: keyof MeasurementFormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const save = async () => {
    if (!saved) {
      await measurementsApi.create(patientId, toCreateInput(values));
    } else {
      const changes = toChanges(values, saved);
      // Nothing touched: the API would answer that there is nothing to save.
      if (Object.keys(changes).length === 0) return onCancel();
      await measurementsApi.update(patientId, saved.id, changes);
    }
    notify(saved ? messages.patientForm.saved : text.saved);
    onChanged();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateMeasurement(values, today);
    setErrors(found);
    setFailure('');
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus(),
      );
      return;
    }
    setSaving(true);
    try {
      await save();
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form ref={form} method="post" noValidate onSubmit={submit} className="flex flex-col gap-4">
      <DatePicker
        label={text.date}
        value={values.date}
        min={MIN_MEASUREMENT_DATE}
        max={today}
        error={errors.date}
        onChange={(value) => set('date', value)}
      />
      <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-3">
        {INPUT_METRICS.map((metric) => (
          <TextField
            key={metric.key}
            label={text.withUnit(metric.label, metric.unit)}
            inputMode={metric.integer ? 'numeric' : 'decimal'}
            autoComplete="off"
            value={values[metric.key]}
            error={errors[metric.key]}
            onChange={(event) => set(metric.key, event.target.value)}
          />
        ))}
      </div>
      <p className="text-[0.8125rem] text-muted">{text.bmiNote}</p>
      <TextArea
        label={text.notes}
        rows={2}
        maxLength={NOTES_LIMIT}
        value={values.notes}
        error={errors.notes}
        onChange={(event) => set('notes', event.target.value)}
      />
      {Object.values(errors).some(Boolean) && <InlineError>{text.check}</InlineError>}
      {failure && <InlineError>{failure}</InlineError>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {saved && (
          <div className="mr-auto">
            <RemoveMeasurement patientId={patientId} record={saved} disabled={saving} onRemoved={onChanged} />
          </div>
        )}
        <Button variant="secondary" disabled={saving} onClick={onCancel}>
          {messages.common.cancel}
        </Button>
        <Button type="submit" loading={saving} loadingText={text.saving}>
          {saved ? text.saveChanges : text.save}
        </Button>
      </div>
    </form>
  );
};

export { MeasurementForm };
