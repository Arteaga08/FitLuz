'use client';

import { useEffect, useState } from 'react';
import { exercisesApi } from '@/lib/api/exercises';
import { useLastLoaded } from '@/lib/api/useLastLoaded';
import { useResource } from '@/lib/api/useResource';

const SEARCH_DELAY_MS = 300;

type Filters = { categoryId: string; equipmentId: string; includeArchived: boolean };

const useExerciseList = (revision: number) => {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [filters, setFilters] = useState<Filters>({ categoryId: '', equipmentId: '', includeArchived: false });
  // "Mostrar más" belongs to one search: changing it starts again from the first page.
  const query = JSON.stringify({ search: term, ...filters });
  const [shown, setShown] = useState({ query, pages: 1 });
  const pages = shown.query === query ? shown.pages : 1;

  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const list = useResource(
    query,
    async () => {
      const loaded = await Promise.all(
        Array.from({ length: pages }, (_, index) => exercisesApi.list({ search: term, ...filters, page: index + 1 })),
      );
      return {
        items: loaded.flatMap((page) => page.items),
        total: loaded[0]?.meta.total ?? 0,
        pages,
        narrowed: Boolean(term || filters.categoryId || filters.equipmentId),
      };
    },
    `${pages}:${revision}`,
  );

  const data = useLastLoaded(list.data, list.error);

  return {
    ...list,
    data,
    stale: Boolean(data) && !list.data,
    search,
    setSearch,
    filters,
    setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) =>
      setFilters((current) => ({ ...current, [key]: value })),
    loadingMore: !list.error && Boolean(list.data) && list.data!.pages < pages,
    showMore: () => setShown({ query, pages: pages + 1 }),
  };
};

export { useExerciseList };
export type { Filters };
