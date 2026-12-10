'use client';

import { useState } from 'react';

// What was last on screen stays while another filter loads, so the page does not jump. A failure drops it.
const useLastLoaded = <T>(data: T | undefined, error?: string) => {
  const [last, setLast] = useState(data);
  const shown = data ?? (error ? undefined : last);
  if (shown !== last) setLast(shown);
  return shown;
};

export { useLastLoaded };
