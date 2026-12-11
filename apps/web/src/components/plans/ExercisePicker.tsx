'use client';

import type { ExerciseDto } from '@app/shared';
import { PlusIcon } from '@phosphor-icons/react/ssr';
import { ExerciseThumb } from '@/components/library/ExerciseThumb';
import { SearchBox } from '@/components/library/SearchBox';
import { useExerciseList } from '@/components/library/useExerciseList';
import { LoadError } from '@/components/patients/LoadError';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { messages } from '@/lib/messages/es-MX';

const text = messages.routineEditor.picker;

// The library without its archived exercises, which are never offered.
const ExercisePicker = ({ onPick }: { onPick: (exercise: ExerciseDto) => void }) => {
  const list = useExerciseList(0);
  const { data, error } = list;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex">
        <SearchBox label={text.search} value={list.search} onChange={list.setSearch} />
      </div>
      {!data && error ? (
        <LoadError message={error} onRetry={list.retry} />
      ) : !data ? (
        <div aria-busy="true" aria-label={text.loading} className="flex flex-col gap-2">
          {[1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-[76px]" />
          ))}
        </div>
      ) : data.items.length === 0 && !error ? (
        <p className="py-3 text-center text-muted">{list.narrowed ? text.noMatch : text.empty}</p>
      ) : (
        <>
          <ul aria-busy={list.stale} className="divide-y divide-border">
            {data.items.map((exercise) => (
              <li key={exercise.id}>
                <button
                  type="button"
                  aria-label={text.add(exercise.name)}
                  onClick={() => onPick(exercise)}
                  className="flex min-h-[76px] w-full items-center gap-3 rounded-control px-1 py-2.5 text-left hover:bg-raised"
                >
                  <ExerciseThumb src={exercise.imageUrl} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{exercise.name}</span>
                    <span className="block truncate text-[0.8125rem] text-muted">
                      {exercise.categoryName} · {exercise.equipmentName}
                    </span>
                  </span>
                  <PlusIcon weight="bold" size={18} aria-hidden="true" className="shrink-0 text-muted" />
                </button>
              </li>
            ))}
          </ul>
          {error ? (
            <LoadError message={error} onRetry={list.retry} />
          ) : (
            data.items.length < data.total && (
              <Button
                variant="secondary"
                className="self-center"
                loading={list.loadingMore}
                loadingText={text.loadingMore}
                onClick={list.showMore}
              >
                {text.more}
              </Button>
            )
          )}
        </>
      )}
    </div>
  );
};

export { ExercisePicker };
