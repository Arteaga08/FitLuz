'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

const LIBRARY_TABS = ['ejercicios', 'alimentos', 'plantillas'] as const;
type LibraryTab = (typeof LIBRARY_TABS)[number];

// The tab lives in the address, so a reload stays where she was.
const useLibraryTab = () => {
  const asked = useSearchParams().get('vista');
  const tab: LibraryTab = LIBRARY_TABS.find((item) => item === asked) ?? 'ejercicios';

  const selectTab = useCallback((value: LibraryTab) => {
    const url = new URL(window.location.href);
    url.searchParams.set('vista', value);
    window.history.replaceState(null, '', url);
  }, []);

  return { tab, selectTab };
};

export { useLibraryTab };
export type { LibraryTab };
