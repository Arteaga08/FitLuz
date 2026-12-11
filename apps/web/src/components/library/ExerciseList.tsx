'use client';

import type { ExerciseDto } from '@app/shared';
import { BarbellIcon, MagnifyingGlassIcon, PlusIcon, TagIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { LoadError } from '@/components/patients/LoadError';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { messages } from '@/lib/messages/es-MX';
import { ExerciseDialog, type ExerciseTarget } from './ExerciseDialog';
import { ExerciseFilters } from './ExerciseFilters';
import { ExerciseRow } from './ExerciseRow';
import { TermsDialog } from './terms/TermsDialog';
import { useExerciseList } from './useExerciseList';
import { useLibraryTerms } from './useLibraryTerms';

const text = messages.library.exercises;

const ExerciseList = () => {
  // Goes up after every change, so the list and the terms are read again.
  const [revision, setRevision] = useState(0);
  const changed = () => setRevision((value) => value + 1);
  const list = useExerciseList(revision);
  const terms = useLibraryTerms(revision);
  const [target, setTarget] = useState<ExerciseTarget>(null);
  const [editingTerms, setEditingTerms] = useState(false);
  const { categories, equipment } = terms.data ?? { categories: [], equipment: [] };
  const { data, error } = list;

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
        <Button variant="secondary" disabled={!terms.data} onClick={() => setEditingTerms(true)}>
          <TagIcon weight="bold" size={18} aria-hidden="true" />
          {text.terms}
        </Button>
      </ExerciseFilters>
      <Button className="w-full" disabled={!terms.data} onClick={() => setTarget('new')}>
        <PlusIcon weight="bold" size={18} aria-hidden="true" />
        {text.new}
      </Button>
      {terms.error && <LoadError message={terms.error} onRetry={terms.retry} />}

      {!data && error ? (
        <LoadError message={error} onRetry={list.retry} />
      ) : !data ? (
        <div aria-busy="true" aria-label={text.loading} className="flex flex-col gap-2">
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
              : { label: messages.common.createFirst, onClick: () => setTarget('new'), disabled: !terms.data }
          }
        />
      ) : (
        <>
          <ul
            aria-label={text.list}
            aria-busy={list.stale}
            className="divide-y divide-border overflow-hidden rounded-panel bg-surface"
          >
            {data.items.map((exercise: ExerciseDto) => (
              <ExerciseRow key={exercise.id} exercise={exercise} onOpen={() => setTarget(exercise)} />
            ))}
          </ul>
          {error ? (
            <LoadError message={error} onRetry={list.retry} />
          ) : data.items.length < data.total && (
            <Button
              variant="secondary"
              className="self-center"
              loading={list.loadingMore}
              loadingText={text.loadingMore}
              onClick={list.showMore}
            >
              {text.more}
            </Button>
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
