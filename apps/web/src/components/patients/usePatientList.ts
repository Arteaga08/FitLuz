'use client';

import type { PatientStatus } from '@app/shared';
import { useEffect, useState } from 'react';
import { patientsApi } from '@/lib/api/patients';
import { useResource } from '@/lib/api/useResource';

const SEARCH_DELAY_MS = 300;

// What was last on screen stays while another filter loads, so the page does not jump. A failure drops it.
const useLastLoaded = <T>(data: T | undefined, error?: string) => {
  const [last, setLast] = useState(data);
  const shown = data ?? (error ? undefined : last);
  if (shown !== last) setLast(shown);
  return shown;
};

const usePatientList = (revision: number) => {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState<PatientStatus>('active');
  // "Mostrar más" belongs to one search: changing it starts again from the first page.
  const query = `${status}:${term}`;
  const [shown, setShown] = useState({ query, pages: 1 });
  const pages = shown.query === query ? shown.pages : 1;
  // The header counts everyone in the filter, not the matches of a search.
  const everyone = useResource(
    status,
    async () => ({ status, total: (await patientsApi.list({ search: '', status, page: 1 })).meta.total }),
    String(revision),
  );

  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const list = useResource(
    query,
    async () => {
      const loaded = await Promise.all(
        Array.from({ length: pages }, (_, index) => patientsApi.list({ search: term, status, page: index + 1 })),
      );
      const items = loaded.flatMap((page) => page.items);
      return { items, total: loaded[0]?.meta.total ?? 0, pages, status, term };
    },
    `${pages}:${revision}`,
  );

  const data = useLastLoaded(list.data, list.error);
  const count = useLastLoaded(everyone.data, everyone.error);

  return {
    ...list,
    data,
    stale: Boolean(data) && !list.data,
    search,
    setSearch,
    status,
    setStatus,
    count,
    loadingMore: !list.error && Boolean(list.data) && list.data!.pages < pages,
    showMore: () => setShown({ query, pages: pages + 1 }),
  };
};

export { usePatientList };
