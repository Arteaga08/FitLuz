'use client';

import type { ExerciseDto, ExerciseMeasure, LibraryTermDto } from '@app/shared';
import { ArchiveIcon } from '@/components/icons/glyphs/ArchiveIcon';
import { ArrowCounterClockwiseIcon } from '@/components/icons/glyphs/ArrowCounterClockwiseIcon';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/ToastProvider';
import { ApiError, toErrorMessage } from '@/lib/api/client';
import { exercisesApi } from '@/lib/api/exercises';
import { categoriesApi, equipmentApi } from '@/lib/api/libraryTerms';
import { toPhotoError } from '@/lib/library/imageFile';
import { EXERCISE_NAME_MAX } from '@/lib/library/limits';
import { suggestMeasure } from '@/lib/library/measure';
import { messages } from '@/lib/messages/es-MX';
import { PhotoField } from './PhotoField';
import { TermField } from './TermField';
import { usePhotoDraft } from './usePhotoDraft';

type ExerciseFormProps = {
  exercise: ExerciseDto | null;
  categories: LibraryTermDto[];
  equipment: LibraryTermDto[];
  onChanged: () => void;
  onSaved: (exercise: ExerciseDto) => void;
  onClose: () => void;
};

type Errors = { name?: string; categoryId?: string; equipmentId?: string };

const text = messages.library.exercise;

const measureOptions = [
  { value: 'reps_weight', label: text.measureRepsWeight },
  { value: 'time', label: text.measureTime },
];

const firstActive = (terms: LibraryTermDto[]) => terms.find((term) => term.active)?.id ?? '';

const ExerciseForm = ({ exercise, categories, equipment, onChanged, onSaved, onClose }: ExerciseFormProps) => {
  const notify = useToast();
  const [typed, setValues] = useState({
    name: exercise?.name ?? '',
    categoryId: exercise?.categoryId ?? '',
    equipmentId: exercise?.equipmentId ?? '',
    // Empty until she picks one: then the category of a new exercise suggests it.
    measure: (exercise?.measure ?? '') as ExerciseMeasure | '',
  });
  // With nothing picked the first one counts, also the first one she adds from this dialog.
  const values = {
    ...typed,
    categoryId: typed.categoryId || firstActive(categories),
    equipmentId: typed.equipmentId || firstActive(equipment),
    measure: typed.measure || suggestMeasure(categories.find((term) => term.id === (typed.categoryId || firstActive(categories)))?.name),
  };
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState<'save' | 'toggle' | null>(null);
  const photo = usePhotoDraft(exercise?.imageUrl ?? null);
  const busy = saving !== null;
  useDialogLock(busy);

  const set = (field: keyof typeof typed, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  // The exercise first, then its photo: the API takes them separately.
  const save = async (active?: boolean) => {
    const name = values.name.trim();
    const found: Errors = {
      ...(!name && { name: text.missingName }),
      ...(!values.categoryId && { categoryId: text.missingCategory }),
      ...(!values.equipmentId && { equipmentId: text.missingEquipment }),
    };
    setErrors(found);
    setFailure('');
    photo.setError('');
    if (Object.keys(found).length > 0) return;

    setSaving(active === undefined ? 'save' : 'toggle');
    let saved: ExerciseDto;
    try {
      const input = { ...values, name };
      saved = exercise
        ? await exercisesApi.update(exercise.id, { ...input, ...(active !== undefined && { active }) })
        : await exercisesApi.create(input);
    } catch (error) {
      // The only conflict is a repeated name.
      if (error instanceof ApiError && error.status === 409) setErrors({ name: error.message });
      else setFailure(toErrorMessage(error));
      setSaving(null);
      return;
    }
    onChanged();

    try {
      if (photo.file) await exercisesApi.setImage(saved.id, photo.file);
      else if (photo.removing) await exercisesApi.removeImage(saved.id);
    } catch (error) {
      // What was saved stays; trying again must edit it, not create a second one.
      onSaved(saved);
      photo.setError(toPhotoError(error));
      setSaving(null);
      return;
    }
    onChanged();
    notify(active === undefined ? text.saved : active ? text.restoredDone : text.archivedDone);
    onClose();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save();
  };

  return (
    <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-5">
      <PhotoField url={photo.url} error={photo.error} disabled={busy} onChoose={photo.choose} onRemove={photo.remove} />
      <TextField
        label={text.name}
        placeholder={text.namePlaceholder}
        maxLength={EXERCISE_NAME_MAX}
        autoComplete="off"
        value={values.name}
        error={errors.name}
        onChange={(event) => set('name', event.target.value)}
      />
      <Select
        label={text.measure}
        options={measureOptions}
        value={values.measure}
        onChange={(value) => set('measure', value)}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <TermField
          label={text.category}
          placeholder={messages.library.terms.categories.placeholder}
          terms={categories}
          value={values.categoryId}
          error={errors.categoryId}
          onChange={(value) => set('categoryId', value)}
          create={categoriesApi.create}
          onAdded={onChanged}
        />
        <TermField
          label={text.equipment}
          placeholder={messages.library.terms.equipment.placeholder}
          terms={equipment}
          value={values.equipmentId}
          error={errors.equipmentId}
          onChange={(value) => set('equipmentId', value)}
          create={equipmentApi.create}
          onAdded={onChanged}
        />
      </div>
      {failure && <InlineError>{failure}</InlineError>}
      <div className="flex flex-wrap justify-end gap-2">
        {exercise && (
          <Button
            variant="ghost"
            className="mr-auto"
            disabled={busy}
            loading={saving === 'toggle'}
            loadingText={text.saving}
            onClick={() => void save(!exercise.active)}
          >
            {exercise.active ? (
              <ArchiveIcon weight="bold" size={18} aria-hidden="true" />
            ) : (
              <ArrowCounterClockwiseIcon weight="bold" size={18} aria-hidden="true" />
            )}
            {exercise.active ? text.archive : text.restore}
          </Button>
        )}
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          {messages.common.cancel}
        </Button>
        <Button type="submit" disabled={busy} loading={saving === 'save'} loadingText={text.saving}>
          {text.save}
        </Button>
      </div>
    </form>
  );
};

export { ExerciseForm };
