'use client';

import type { FoodDto } from '@app/shared';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/ToastProvider';
import { ApiError, toErrorMessage } from '@/lib/api/client';
import { foodsApi } from '@/lib/api/foods';
import { FOOD_NAME_MAX } from '@/lib/library/limits';
import { checkPortion, formatPortion, parsePortion, type PortionProblem } from '@/lib/library/portion';
import { messages } from '@/lib/messages/es-MX';
import { PortionField } from './PortionField';
import { RemoveFood } from './RemoveFood';

type FoodFormProps = { food: FoodDto | null; onChanged: () => void; onClose: () => void };

const text = messages.library.food;

const FoodForm = ({ food, onChanged, onClose }: FoodFormProps) => {
  const notify = useToast();
  const [name, setName] = useState(food?.name ?? '');
  const [portion, setPortion] = useState(() => parsePortion(food?.defaultPortion ?? ''));
  const [portionProblem, setPortionProblem] = useState<PortionProblem | null>(null);
  const [nameError, setNameError] = useState('');
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  useDialogLock(saving);

  const done = () => {
    onChanged();
    onClose();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const input = { name: name.trim(), defaultPortion: formatPortion(portion.amount, portion.unit) };
    const problem = checkPortion(portion.amount, portion.unit);
    setNameError(input.name ? '' : text.missingName);
    setPortionProblem(problem);
    setFailure('');
    if (!input.name || problem) return;

    setSaving(true);
    try {
      await (food ? foodsApi.update(food.id, input) : foodsApi.create(input));
    } catch (error) {
      // The only conflict is a repeated name.
      if (error instanceof ApiError && error.status === 409) setNameError(error.message);
      else setFailure(toErrorMessage(error));
      setSaving(false);
      return;
    }
    notify(text.saved);
    done();
  };

  return (
    <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-5">
      <TextField
        label={text.name}
        placeholder={text.namePlaceholder}
        maxLength={FOOD_NAME_MAX}
        autoComplete="off"
        value={name}
        error={nameError}
        onChange={(event) => {
          setName(event.target.value);
          setNameError('');
        }}
      />
      <PortionField
        amount={portion.amount}
        unit={portion.unit}
        problem={portionProblem}
        onAmount={(amount) => {
          setPortion((current) => ({ ...current, amount }));
          setPortionProblem(null);
        }}
        onUnit={(unit) => {
          setPortion((current) => ({ ...current, unit }));
          setPortionProblem(null);
        }}
      />
      {failure && <InlineError>{failure}</InlineError>}
      <div className="flex flex-wrap justify-end gap-2">
        {food && (
          <div className="mr-auto">
            <RemoveFood food={food} disabled={saving} onRemoved={done} />
          </div>
        )}
        <Button variant="secondary" disabled={saving} onClick={onClose}>
          {messages.common.cancel}
        </Button>
        <Button type="submit" loading={saving} loadingText={text.saving}>
          {text.save}
        </Button>
      </div>
    </form>
  );
};

export { FoodForm };
