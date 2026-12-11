'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

const FILE_TABS = ['datos', 'seguimiento', 'planes', 'libreta', 'citas', 'consentimiento'] as const;
type FileTab = (typeof FILE_TABS)[number];

const write = (method: 'pushState' | 'replaceState', changes: (params: URLSearchParams) => void) => {
  const url = new URL(window.location.href);
  changes(url.searchParams);
  // Next keeps useSearchParams in step with the history, without asking the server for the page again.
  window.history[method](null, '', url);
};

// False when the record came with the address (a link or a reload): there is nothing of ours to go back to.
let pushed = false;

const openRecord = (id: string, first?: FileTab) => {
  // From inside the same record (an appointment's "Expediente") only the tab changes: "back" must still close it.
  const already = new URL(window.location.href).searchParams.get('expediente') === id;
  if (!already) pushed = true;
  write(already ? 'replaceState' : 'pushState', (next) => {
    next.set('expediente', id);
    if (first) next.set('pestana', first);
    else next.delete('pestana');
  });
};

// The open record lives in the address, so any section can open it and "back" closes it.
const useFileParams = () => {
  const params = useSearchParams();
  const asked = params.get('pestana');
  const tab: FileTab = FILE_TABS.find((item) => item === asked) ?? 'seguimiento';
  const selectTab = useCallback((value: FileTab) => write('replaceState', (next) => next.set('pestana', value)), []);
  const close = useCallback(() => {
    if (pushed) {
      pushed = false;
      window.history.back();
      return;
    }
    write('replaceState', (next) => {
      next.delete('expediente');
      next.delete('pestana');
    });
  }, []);

  return { patientId: params.get('expediente'), tab, open: openRecord, selectTab, close };
};

export { openRecord, useFileParams };
export type { FileTab };
