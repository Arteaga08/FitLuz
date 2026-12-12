'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { leaveTo } from '@/lib/navigation/leaveTo';
import { ApiError, toErrorMessage } from './client';

type Result<T> = { key: string; data?: T; error?: string };

/**
 * Loads something from the API. A new `key` starts over (skeleton); a new `version` loads again while the old
 * data stays on screen.
 */
const useResource = <T>(key: string, load: () => Promise<T>, version = '') => {
  const [result, setResult] = useState<Result<T>>({ key: '' });
  const [attempt, setAttempt] = useState(0);
  const loader = useRef(load);

  useEffect(() => {
    loader.current = load;
  });

  useEffect(() => {
    let stale = false;
    loader
      .current()
      .then((data) => {
        if (!stale) setResult({ key, data });
      })
      .catch((error: unknown) => {
        if (stale) return;
        // The session is gone and could not be renewed. The patient has her own door.
        if (error instanceof ApiError && error.status === 401) {
          return leaveTo(window.location.pathname.startsWith('/mi-libreta') ? '/mi-libreta/entrar' : '/entrar');
        }
        // What was already loaded for this key stays; the caller decides whether to keep showing it.
        const message = toErrorMessage(error);
        setResult((previous) =>
          previous.key === key && previous.data !== undefined
            ? { key, data: previous.data, error: message }
            : { key, error: message },
        );
      });
    return () => {
      stale = true;
    };
  }, [key, version, attempt]);

  const current = result.key === key ? result : undefined;
  const setData = useCallback((data: T) => setResult({ key, data }), [key]);
  const retry = useCallback(() => {
    // Clears the error; data stays if there was any, otherwise the skeleton shows again.
    setResult(({ key: loaded, data }) => (data === undefined ? { key: loaded } : { key: loaded, data }));
    setAttempt((value) => value + 1);
  }, []);

  return { data: current?.data, error: current?.error, retry, setData };
};

export { useResource };
