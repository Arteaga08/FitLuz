'use client';

import type { TagDto } from '@app/shared';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { MultiSelect } from '@/components/ui/MultiSelect';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { toErrorMessage } from '@/lib/api/client';
import { toIso } from '@/lib/dates/calendar';
import { messages } from '@/lib/messages/es-MX';
import {
  GOAL_LIMIT,
  MAX_TAGS,
  MIN_BIRTH_DATE,
  toPatientInput,
  validatePatientForm,
  type PatientFormErrors,
  type PatientFormValues,
  type PatientInput,
} from '@/lib/patients/patientForm';
import { ClinicalFields } from './ClinicalFields';

type PatientFormProps = {
  initial: PatientFormValues;
  /** Editing also shows tags and clinical data. */
  tags?: TagDto[];
  submitLabel: string;
  onSubmit: (input: PatientInput) => Promise<void>;
  onCancel: () => void;
};

const text = messages.patientForm;
const sexOptions = Object.entries(text.sexOptions).map(([value, label]) => ({ value, label }));

const PatientForm = ({ initial, tags, submitLabel, onSubmit, onCancel }: PatientFormProps) => {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<PatientFormErrors>({});
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useDialogLock(saving);

  const set = <K extends keyof PatientFormValues>(field: K, value: PatientFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };
  const input = (field: 'firstName' | 'lastName' | 'phone' | 'email' | 'heightCm' | 'goal') => ({
    value: values[field],
    error: errors[field],
    onChange: (event: { target: { value: string } }) => set(field, event.target.value),
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const today = toIso(new Date());
    const found = validatePatientForm(values, today);
    setErrors(found);
    setFailure('');
    if (Object.keys(found).length > 0) {
      // After the marks are on screen, take her to the first one.
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus(),
      );
      return;
    }
    setSaving(true);
    try {
      await onSubmit(toPatientInput(values));
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const today = toIso(new Date());

  return (
    <form ref={form} method="post" noValidate onSubmit={submit} className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label={text.firstName} autoComplete="off" {...input('firstName')} />
        <TextField label={text.lastName} autoComplete="off" {...input('lastName')} />
        <TextField label={text.phone} type="tel" autoComplete="off" {...input('phone')} />
        <TextField label={text.email} type="email" autoComplete="off" {...input('email')} />
        <DatePicker
          label={text.birthDate}
          value={values.birthDate}
          min={MIN_BIRTH_DATE}
          max={today}
          startWithYear
          error={errors.birthDate}
          onChange={(value) => set('birthDate', value)}
        />
        <Select
          label={text.sex}
          options={sexOptions}
          value={values.sex}
          error={errors.sex}
          onChange={(value) => set('sex', value as PatientFormValues['sex'])}
        />
        <TextField label={text.height} inputMode="decimal" autoComplete="off" {...input('heightCm')} />
        <TextField label={text.goal} autoComplete="off" maxLength={GOAL_LIMIT} {...input('goal')} />
        {tags && tags.length > 0 && (
          <MultiSelect
            label={text.tags}
            placeholder={text.noTags}
            options={tags.map((tag) => ({ value: tag.id, label: tag.name }))}
            value={values.tagIds}
            onChange={(value) => set('tagIds', value.slice(0, MAX_TAGS))}
          />
        )}
      </div>
      {tags && <ClinicalFields values={values} errors={errors} onChange={set} />}
      <div className="flex flex-col gap-3">
        {Object.values(errors).some(Boolean) && <InlineError>{text.check}</InlineError>}
        {failure && <InlineError>{failure}</InlineError>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={saving} onClick={onCancel}>
            {messages.common.cancel}
          </Button>
          <Button type="submit" loading={saving} loadingText={text.saving}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
};

export { PatientForm };
