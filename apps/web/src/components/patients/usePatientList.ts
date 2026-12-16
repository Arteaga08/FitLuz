'use client';

import type { PatientStatus } from '@app/shared';
import { useEffect, useState } from 'react';
import { patientsApi } from '@/lib/api/patients';
import { useLastLoaded } from '@/lib/api/useLastLoaded';
import { useResource } from '@/lib/api/useResource';

const SEARCH_DELAY_MS = 300;

type Count = { status: PatientStatus; total: number; revision: number };

const usePatientList = (revision: number) => {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState<PatientStatus>('active');
  // "Mostrar más" belongs to one search: changing it starts again from the first page.
  const query = `${status}:${term}`;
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
        Array.from({ length: pages }, (_, index) => patientsApi.list({ search: term, status, page: index + 1 })),
      );
      const items = loaded.flatMap((page) => page.items);
      return { items, total: loaded[0]?.meta.total ?? 0, pages, status, term, revision };
    },
    `${pages}:${revision}`,
  );

  // The header counts everyone in the filter, not the matches of a search. A list loaded without a search already
  // says how many; it is only asked apart when this filter has not been counted since the last change.
  const [counted, setCounted] = useState<Count>();
  const uncounted = term !== '' && !(counted?.status === status && counted.revision === revision);
  const asked = useResource(
    `${status}:${uncounted}`,
    async (): Promise<Count | undefined> =>
      uncounted
        ? { status, revision, total: (await patientsApi.list({ search: '', status, page: 1 })).meta.total }
        : undefined,
    String(revision),
  );
  const found: Count | undefined = list.data?.term === '' ? list.data : asked.data;
  if (
    found &&
    (found.status !== counted?.status || found.total !== counted.total || found.revision !== counted.revision)
  ) {
    setCounted({ status: found.status, total: found.total, revision: found.revision });
  }

  const data = useLastLoaded(list.data, list.error);
  const count = useLastLoaded(counted?.status === status ? counted : undefined, list.error ?? asked.error);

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
