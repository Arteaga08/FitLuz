import type { ExerciseDto, LibraryTermDto } from "@app/shared";
import { CaretLeftIcon } from '@/components/icons/glyphs/CaretLeftIcon';
import { messages } from "@/lib/messages/es-MX";

const text = messages.library.exercises;

type CategoryTilesProps = {
  categories: LibraryTermDto[];
  exercises: ExerciseDto[];
  includeArchived: boolean;
  /** The picker has nothing to offer in an empty category; the library still shows it. */
  hideEmpty?: boolean;
  onSelect: (categoryId: string) => void;
};

const countByCategory = (
  exercises: ExerciseDto[],
  includeArchived: boolean,
) => {
  const counts = new Map<string, number>();
  for (const exercise of exercises) {
    if (!exercise.active && !includeArchived) continue;
    counts.set(exercise.categoryId, (counts.get(exercise.categoryId) ?? 0) + 1);
  }
  return counts;
};

const CategoryTiles = ({
  categories,
  exercises,
  includeArchived,
  hideEmpty,
  onSelect,
}: CategoryTilesProps) => {
  const counts = countByCategory(exercises, includeArchived);
  const tiles = categories
    .map((category) => ({ category, count: counts.get(category.id) ?? 0 }))
    // An archived category only shows while it still holds exercises.
    .filter(
      ({ category, count }) =>
        (category.active || count > 0) && !(hideEmpty && count === 0),
    );

  return (
    <ul aria-label={text.categories} className="grid grid-cols-2 gap-2.5">
      {tiles.map(({ category, count }) => (
        <li key={category.id}>
          <button
            type="button"
            onClick={() => onSelect(category.id)}
            className="flex min-h-[116px] w-full flex-col gap-2 rounded-panel bg-surface p-4 text-left transition-colors hover:bg-raised"
          >
            <span
              aria-hidden="true"
              className="grid size-9 place-items-center rounded-control bg-brand-soft font-display font-semibold text-brand-strong"
            >
              {category.name.charAt(0).toUpperCase()}
            </span>
            <span className="mt-auto block min-w-0">
              <span className="block truncate font-semibold">
                {category.name}
              </span>
              <span className="block text-[0.8125rem] text-muted">
                {text.count(count)}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
};

const CategoryBack = ({
  name,
  onBack,
}: {
  name: string;
  onBack: () => void;
}) => (
  <div className="flex items-center gap-2">
    <button
      type="button"
      onClick={onBack}
      className="inline-flex h-11 items-center gap-1 rounded-control pr-3 text-sm font-semibold text-brand hover:bg-raised"
    >
      <CaretLeftIcon weight="bold" size={18} aria-hidden="true" />
      {text.categories}
    </button>
    <h3 className="min-w-0 truncate font-display font-semibold">{name}</h3>
  </div>
);

export { CategoryBack, CategoryTiles };
