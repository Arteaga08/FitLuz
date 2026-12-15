'use client';

import { listTemplates, type TemplateItem } from '@/lib/api/templates';
import { useDebouncedSearch } from '../useDebouncedSearch';
import { usePagedList } from '../usePagedList';

const useTemplateList = (kind: TemplateItem['kind'], revision: number) => {
  const { search, setSearch, term } = useDebouncedSearch();
  // The kind is part of the query, so the other kind starts from its first page.
  const list = usePagedList(`${kind}:${term}`, (page) => listTemplates(kind, { search: term, page }), revision);

  return { ...list, narrowed: term !== '', search, setSearch };
};

export { useTemplateList };
