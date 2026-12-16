'use client';

import type { PatientStatus } from '@app/shared';
import { useEffect, useRef, useState } from 'react';
import { patientsApi } from '@/lib/api/patients';
import { useLastLoaded } from '@/lib/api/useLastLoaded';
import { useResource } from '@/lib/api/useResource';
import { useMorePatients } from './useMorePatients';

const SEARCH_DELAY_MS = 300;

type Count = { status: PatientStatus; total: number; revision: number };

const usePatientList = (revision: number) => {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState<PatientStatus>('active');
  // The loaded pages belong to one search: changing it starts again from the first page.
  const query = `${status}:${term}`;
  const onScreen = useRef({ query, pages: 1 });
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const list = useResource(
    query,
    async () => {
      // After a change to a patient, everything already on screen is asked again, so the list does not shrink.
      const pages = onScreen.current.query === query ? onScreen.current.pages : 1;
      const loaded = await Promise.all(
        Array.from({ length: pages }, (_, index) => patientsApi.list({ search: term, status, page: index + 1 })),
      );
      const items = loaded.flatMap((page) => page.items);
      return { items, total: loaded[0]?.meta.total ?? 0, pages, status, term, revision };
    },
    String(revision),
  );
  const more = useMorePatients(list.data, revision, list.setData);
  useEffect(() => {
    if (list.data) onScreen.current = { query, pages: list.data.pages };
  }, [query, list.data]);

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
    loadingMore: more.loading,
    moreError: more.error,
    showMore: more.load,
  };
};

export { usePatientList };
