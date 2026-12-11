'use client';

import { useState } from 'react';
import type { Page } from '@/lib/api/client';
import { useLastLoaded } from '@/lib/api/useLastLoaded';
import { useResource } from '@/lib/api/useResource';

/**
 * A list that grows with "Mostrar más". `query` names the search: changing it starts again from the first page.
 * A new `revision` reads the pages on screen again.
 */
const usePagedList = <T>(query: string, loadPage: (page: number) => Promise<Page<T>>, revision: number) => {
  const [shown, setShown] = useState({ query, pages: 1 });
  const pages = shown.query === query ? shown.pages : 1;

  const list = useResource(
    query,
    async () => {
      const loaded = await Promise.all(Array.from({ length: pages }, (_, index) => loadPage(index + 1)));
      return { items: loaded.flatMap((page) => page.items), total: loaded[0]?.meta.total ?? 0, pages, query };
    },
    `${pages}:${revision}`,
  );

  const data = useLastLoaded(list.data, list.error);

  return {
    ...list,
    data,
    stale: Boolean(data) && !list.data,
    loadingMore: !list.error && Boolean(list.data) && list.data!.pages < pages,
    showMore: () => setShown({ query, pages: pages + 1 }),
  };
};

export { usePagedList };
