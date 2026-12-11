'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useRef } from 'react';

const FILE_TABS = ['datos', 'seguimiento', 'planes', 'libreta', 'consentimiento'] as const;
type FileTab = (typeof FILE_TABS)[number];

const write = (method: 'pushState' | 'replaceState', changes: (params: URLSearchParams) => void) => {
  const url = new URL(window.location.href);
  changes(url.searchParams);
  // Next keeps useSearchParams in step with the history, without asking the server for the page again.
  window.history[method](null, '', url);
};

// The open record lives in the address, so any section can open it and "back" closes it.
const useFileParams = () => {
  const params = useSearchParams();
  const asked = params.get('pestana');
  const tab: FileTab = FILE_TABS.find((item) => item === asked) ?? 'seguimiento';
  // False when the record came with the address (a link or a reload): there is nothing of ours to go back to.
  const pushed = useRef(false);

  const open = useCallback((id: string, first?: FileTab) => {
    pushed.current = true;
    write('pushState', (next) => {
      next.set('expediente', id);
      if (first) next.set('pestana', first);
      else next.delete('pestana');
    });
  }, []);
  const selectTab = useCallback((value: FileTab) => write('replaceState', (next) => next.set('pestana', value)), []);
  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
      return;
    }
    write('replaceState', (next) => {
      next.delete('expediente');
      next.delete('pestana');
    });
  }, []);

  return { patientId: params.get('expediente'), tab, open, selectTab, close };
};

export { useFileParams };
export type { FileTab };
