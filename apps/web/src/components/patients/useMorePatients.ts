'use client';

import type { PatientStatus, PatientSummary } from '@app/shared';
import { useEffect, useRef, useState } from 'react';
import { toErrorMessage } from '@/lib/api/client';
import { patientsApi } from '@/lib/api/patients';
import { leftSignedOut } from '@/lib/api/useResource';

type LoadedPatients = {
  items: PatientSummary[];
  total: number;
  pages: number;
  status: PatientStatus;
  term: string;
  revision: number;
};

type Request = { key: string; error?: string };

const keyOf = ({ status, term, revision, pages }: LoadedPatients) => `${status}:${term}:${revision}:${pages}`;

/** "Mostrar más": asks only for the page after the loaded ones and adds it at the end. */
const useMorePatients = (
  loaded: LoadedPatients | undefined,
  revision: number,
  setLoaded: (next: LoadedPatients) => void,
) => {
  const [request, setRequest] = useState<Request>();
  const onScreen = useRef(loaded);
  const pending = useRef<string>(undefined);
  useEffect(() => {
    onScreen.current = loaded;
  });

  const load = async () => {
    // Nothing to add to while another search loads, or while the list reloads after a change.
    if (!loaded || loaded.revision !== revision) return;
    const key = keyOf(loaded);
    if (pending.current === key) return;
    pending.current = key;
    setRequest({ key });
    // An answer for a list that is no longer on screen is dropped.
    const current = () => (onScreen.current && keyOf(onScreen.current) === key ? onScreen.current : undefined);
    try {
      const next = await patientsApi.list({ search: loaded.term, status: loaded.status, page: loaded.pages + 1 });
      const base = current();
      if (!base) return;
      // Someone added meanwhile pushes a row into the next page: it is not listed twice.
      const known = new Set(base.items.map((patient) => patient.id));
      setLoaded({
        ...base,
        items: [...base.items, ...next.items.filter((patient) => !known.has(patient.id))],
        total: next.meta.total,
        pages: base.pages + 1,
      });
      setRequest(undefined);
    } catch (error) {
      if (current() && !leftSignedOut(error)) setRequest({ key, error: toErrorMessage(error) });
    } finally {
      if (pending.current === key) pending.current = undefined;
    }
  };

  const mine = loaded && request?.key === keyOf(loaded) ? request : undefined;

  return { load, loading: Boolean(mine) && !mine?.error, error: mine?.error };
};

export { useMorePatients };
export type { LoadedPatients };
