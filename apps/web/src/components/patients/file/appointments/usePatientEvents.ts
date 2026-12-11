'use client';

import { useState } from 'react';
import { useAgendaActions } from '@/components/agenda/AgendaProvider';
import { calendarApi } from '@/lib/api/calendar';
import { useResource } from '@/lib/api/useResource';

// Every page asked for so far is read again after a change, so nothing on screen goes stale.
const usePatientEvents = (patientId: string) => {
  const { revision } = useAgendaActions();
  const [pages, setPages] = useState(1);
  const result = useResource(
    patientId,
    async () => {
      const loaded = await Promise.all(
        Array.from({ length: pages }, (_, index) => calendarApi.patientEvents(patientId, index + 1)),
      );
      return { pages, events: loaded.flatMap((page) => page.items), total: loaded[0]!.meta.pages };
    },
    `${revision}:${pages}`,
  );

  // The next page was asked for and did not come.
  const moreFailed = Boolean(result.data && result.data.pages < pages && result.error);

  return {
    events: result.data?.events,
    error: moreFailed ? undefined : result.error,
    moreError: moreFailed ? result.error : undefined,
    retry: result.retry,
    hasMore: result.data ? result.data.pages < result.data.total : false,
    loadingMore: result.data ? result.data.pages < pages && !result.error : false,
    more: () => (moreFailed ? result.retry() : setPages((result.data?.pages ?? 0) + 1)),
  };
};

export { usePatientEvents };
