'use client';

import { useSyncExternalStore } from 'react';

// Four dates on a laptop, three on a phone: more would force a sideways scroll.
const WIDE = '(min-width: 600px)';

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia?.(WIDE);
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
};

const columns = () => (window.matchMedia?.(WIDE).matches === false ? 3 : 4);

const useColumnsPerPage = () => useSyncExternalStore(subscribe, columns, () => 4);

export { useColumnsPerPage };
