"use client";

import type { ExerciseDto } from "@app/shared";
import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import {
  CategoryBack,
  CategoryTiles,
} from "@/components/library/CategoryTiles";
import { ExerciseGroups } from "@/components/library/ExerciseGroups";
import { ExerciseThumb } from "@/components/library/ExerciseThumb";
import { SearchBox } from "@/components/library/SearchBox";
import { useExerciseList } from "@/components/library/useExerciseList";
import { useLibraryTerms } from "@/components/library/useLibraryTerms";
import { exercisesApi } from "@/lib/api/exercises";
import { useResource } from "@/lib/api/useResource";
import { LoadError } from "@/components/patients/LoadError";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { messages } from "@/lib/messages/es-MX";

const text = messages.routineEditor.picker;

// The library without its archived exercises, which are never offered.
const ExercisePicker = ({
  onPick,
}: {
  onPick: (exercise: ExerciseDto) => void;
}) => {
  const list = useExerciseList(0);
  const terms = useLibraryTerms(0);
  const counts = useResource("exercise-counts", exercisesApi.all);
  const { data, error } = list;
  const categoryId = list.filters.categoryId;
  const category = terms.data?.categories.find(
    (term) => term.id === categoryId,
  );
  const showTiles = !list.search && !categoryId && counts.data?.length !== 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex">
        <SearchBox
          label={text.search}
          value={list.search}
          onChange={list.setSearch}
        />
      </div>
      {showTiles ? (
        terms.error || (counts.error && !counts.data) ? (
          <LoadError
            message={terms.error ?? counts.error ?? ""}
            onRetry={() => {
              terms.retry();
              counts.retry();
            }}
          />
        ) : !terms.data || !counts.data ? (
          <div
            aria-busy="true"
            aria-label={text.loading}
            className="grid grid-cols-2 gap-2.5"
          >
            {[1, 2, 3, 4].map((tile) => (
              <Skeleton key={tile} className="h-[116px]" />
            ))}
          </div>
        ) : (
          <CategoryTiles
            categories={terms.data.categories}
            exercises={counts.data}
            includeArchived={false}
            hideEmpty
            onSelect={(id) => list.setFilter("categoryId", id)}
          />
        )
      ) : (
        <>
          {category && (
            <CategoryBack
              name={category.name}
              onBack={() => list.setFilter("categoryId", "")}
            />
          )}
          {!data && error ? (
            <LoadError message={error} onRetry={list.retry} />
          ) : !data ? (
            <div
              aria-busy="true"
              aria-label={text.loading}
              className="flex flex-col gap-2"
            >
              {[1, 2, 3].map((row) => (
                <Skeleton key={row} className="h-[76px]" />
              ))}
            </div>
          ) : data.items.length === 0 && !error ? (
            <p className="py-3 text-center text-muted">
              {list.narrowed ? text.noMatch : text.empty}
            </p>
          ) : (
            <>
              <ExerciseGroups
                items={data.items}
                busy={list.stale}
                headings={!category}
                renderItem={(exercise) => (
                  <li key={exercise.id}>
                    <button
                      type="button"
                      aria-label={text.add(exercise.name)}
                      onClick={() => onPick(exercise)}
                      className="flex min-h-[76px] w-full items-center gap-3 rounded-control px-1 py-2.5 text-left hover:bg-raised"
                    >
                      <ExerciseThumb src={exercise.imageUrl} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {exercise.name}
                        </span>
                        <span className="block truncate text-[0.8125rem] text-muted">
                          {exercise.equipmentName}
                        </span>
                      </span>
                      <PlusIcon
                        weight="bold"
                        size={18}
                        aria-hidden="true"
                        className="shrink-0 text-muted"
                      />
                    </button>
                  </li>
                )}
              />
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
        </>
      )}
    </div>
  );
};

export { ExercisePicker };
