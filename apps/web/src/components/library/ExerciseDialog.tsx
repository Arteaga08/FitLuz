'use client';

import type { ExerciseDto, LibraryTermDto } from '@app/shared';
import { Dialog } from '@/components/ui/Dialog';
import { messages } from '@/lib/messages/es-MX';
import { ExerciseForm } from './ExerciseForm';

/** The exercise being edited, a new one, or nothing. */
type ExerciseTarget = ExerciseDto | 'new' | null;

type ExerciseDialogProps = {
  target: ExerciseTarget;
  categories: LibraryTermDto[];
  equipment: LibraryTermDto[];
  /** Something was written: the list is out of date. */
  onChanged: () => void;
  /** A new exercise now exists, even if its photo is still missing. */
  onSaved: (exercise: ExerciseDto) => void;
  onClose: () => void;
};

const text = messages.library.exercise;

const ExerciseDialog = ({ target, categories, equipment, onChanged, onSaved, onClose }: ExerciseDialogProps) => {
  const exercise = target === 'new' ? null : target;

  return (
    <Dialog open={target !== null} onClose={onClose} title={exercise ? text.editTitle : text.newTitle} keepOnBackdrop>
      <ExerciseForm
        exercise={exercise}
        categories={categories}
        equipment={equipment}
        onChanged={onChanged}
        onSaved={onSaved}
        onClose={onClose}
      />
    </Dialog>
  );
};

export { ExerciseDialog };
export type { ExerciseTarget };
