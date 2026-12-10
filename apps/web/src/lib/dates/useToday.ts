'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

// "Today" belongs to the browser: the server renders nothing, so there is no hydration mismatch.
const useToday = (format: (date: Date) => string) =>
  useSyncExternalStore(
    subscribe,
    () => format(new Date()),
    () => '',
  );

export { useToday };
