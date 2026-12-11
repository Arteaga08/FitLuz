'use client';

import { foodsApi } from '@/lib/api/foods';
import { useDebouncedSearch } from './useDebouncedSearch';
import { usePagedList } from './usePagedList';

const useFoodList = (revision: number) => {
  const { search, setSearch, term } = useDebouncedSearch();
  const list = usePagedList(term, (page) => foodsApi.list({ search: term, page }), revision);

  // `data.query` is the search of what is on screen, which can lag behind what she typed.
  return { ...list, narrowed: Boolean(list.data?.query), search, setSearch };
};

export { useFoodList };
