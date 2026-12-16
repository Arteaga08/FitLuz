"use client";

import type { ExerciseDto } from "@app/shared";
import { BarbellIcon } from '@/components/icons/glyphs/BarbellIcon';
import { MagnifyingGlassIcon } from '@/components/icons/glyphs/MagnifyingGlassIcon';
import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { TagIcon } from '@/components/icons/glyphs/TagIcon';
import { useState } from "react";
import { exercisesApi } from "@/lib/api/exercises";
import { useResource } from "@/lib/api/useResource";
import { LoadError } from "@/components/patients/LoadError";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { messages } from "@/lib/messages/es-MX";
import { CategoryBack, CategoryTiles } from "./CategoryTiles";
import { ExerciseDialog, type ExerciseTarget } from "./ExerciseDialog";
import { ExerciseFilters } from "./ExerciseFilters";
import { ExerciseGroups } from "./ExerciseGroups";
import { ExerciseRow } from "./ExerciseRow";
import { TermsDialog } from "./terms/TermsDialog";
import { useExerciseList } from "./useExerciseList";
import { useLibraryTerms } from "./useLibraryTerms";

const text = messages.library.exercises;

const ExerciseList = () => {
  // Goes up after every change, so the list and the terms are read again.
  const [revision, setRevision] = useState(0);
  const changed = () => setRevision((value) => value + 1);
  const list = useExerciseList(revision);
  const terms = useLibraryTerms(revision);
  const counts = useResource(
    "exercise-counts",
    exercisesApi.all,
    String(revision),
  );
  const [target, setTarget] = useState<ExerciseTarget>(null);
  const [editingTerms, setEditingTerms] = useState(false);
  const { categories, equipment } = terms.data ?? {
    categories: [],
    equipment: [],
  };
  const { data, error } = list;
  const { search, filters } = list;
  const category = categories.find((term) => term.id === filters.categoryId);
  // The categories come first; a search or a filter goes straight to the exercises.
  const showTiles = !search && !filters.categoryId && !filters.equipmentId && counts.data?.length !== 0;

  return (
    <div className="flex flex-col gap-3">
      <ExerciseFilters
        search={list.search}
        onSearch={list.setSearch}
        filters={list.filters}
        onFilter={list.setFilter}
        categories={categories}
        equipment={equipment}
      >
        <Button
          variant="secondary"
          disabled={!terms.data}
          onClick={() => setEditingTerms(true)}
        >
          <TagIcon weight="bold" size={18} aria-hidden="true" />
          {text.terms}
        </Button>
      </ExerciseFilters>
      <Button
        className="w-full"
        disabled={!terms.data}
        onClick={() => setTarget("new")}
      >
        <PlusIcon weight="bold" size={18} aria-hidden="true" />
        {text.new}
      </Button>
      {terms.error && <LoadError message={terms.error} onRetry={terms.retry} />}

      {showTiles ? (
        counts.error && !counts.data ? (
          <LoadError message={counts.error} onRetry={counts.retry} />
        ) : !counts.data || !terms.data ? (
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
            categories={categories}
            exercises={counts.data}
            includeArchived={filters.includeArchived}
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
              {[1, 2, 3, 4].map((row) => (
                <Skeleton key={row} className="h-[76px]" />
              ))}
            </div>
          ) : data.items.length === 0 && !error ? (
            <EmptyState
              icon={list.narrowed ? MagnifyingGlassIcon : BarbellIcon}
              text={list.narrowed ? text.noMatch : text.empty}
              action={
                list.narrowed
                  ? undefined
                  : {
                      label: messages.common.createFirst,
                      onClick: () => setTarget("new"),
                      disabled: !terms.data,
                    }
              }
            />
          ) : (
            <>
              <ExerciseGroups
                items={data.items}
                label={text.list}
                busy={list.stale}
                headings={!category}
                groupClassName="overflow-hidden rounded-panel bg-surface"
                renderItem={(exercise: ExerciseDto) => (
                  <ExerciseRow
                    key={exercise.id}
                    exercise={exercise}
                    onOpen={() => setTarget(exercise)}
                  />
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

      <ExerciseDialog
        target={target}
        categories={categories}
        equipment={equipment}
        onChanged={changed}
        onSaved={setTarget}
        onClose={() => setTarget(null)}
      />
      <TermsDialog
        open={editingTerms}
        categories={categories}
        equipment={equipment}
        revision={revision}
        onChanged={changed}
        onClose={() => setEditingTerms(false)}
      />
    </div>
  );
};

export { ExerciseList };
