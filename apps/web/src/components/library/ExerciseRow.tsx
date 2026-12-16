import type { ExerciseDto } from '@app/shared';
import { CaretRightIcon } from '@/components/icons/glyphs/CaretRightIcon';
import { Chip } from '@/components/ui/Chip';
import { messages } from '@/lib/messages/es-MX';
import { ExerciseThumb } from './ExerciseThumb';

const ExerciseRow = ({ exercise, onOpen }: { exercise: ExerciseDto; onOpen: () => void }) => (
  <li>
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-[76px] w-full items-center gap-3 px-4 py-2.5 text-left -outline-offset-4 hover:bg-raised"
    >
      <ExerciseThumb src={exercise.imageUrl} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{exercise.name}</span>
        <span className="block truncate text-[0.8125rem] text-muted">
          {exercise.categoryName} · {exercise.equipmentName}
        </span>
      </span>
      {!exercise.active && <Chip>{messages.library.exercises.archived}</Chip>}
      <CaretRightIcon weight="bold" size={18} aria-hidden="true" className="shrink-0 text-muted" />
    </button>
  </li>
);

export { ExerciseRow };
