'use client';

import { useState } from 'react';
import { exercisesApi } from '@/lib/api/exercises';
import { useDebouncedSearch } from './useDebouncedSearch';
import { usePagedList } from './usePagedList';

type Filters = { categoryId: string; equipmentId: string; includeArchived: boolean };

const useExerciseList = (revision: number) => {
  const { search, setSearch, term } = useDebouncedSearch();
  const [filters, setFilters] = useState<Filters>({ categoryId: '', equipmentId: '', includeArchived: false });
  const list = usePagedList(
    JSON.stringify({ search: term, ...filters }),
    (page) => exercisesApi.list({ search: term, ...filters, page }),
    revision,
  );
  // Read from what is on screen, which can still be the previous search while the new one loads.
  const shown = list.data ? (JSON.parse(list.data.query) as Filters & { search: string }) : undefined;

  return {
    ...list,
    narrowed: Boolean(shown && (shown.search || shown.categoryId || shown.equipmentId)),
    search,
    setSearch,
    filters,
    setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) =>
      setFilters((current) => ({ ...current, [key]: value })),
  };
};

export { useExerciseList };
export type { Filters };
