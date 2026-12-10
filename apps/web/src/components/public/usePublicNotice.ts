'use client';

import type { PublicNoticeView } from '@app/shared';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, toErrorMessage } from '@/lib/api/client';

type NoticeState =
  | { status: 'loading' }
  | { status: 'ready'; view: PublicNoticeView }
  | { status: 'missing'; message: string }
  | { status: 'error'; message: string };

// Public pages have no session, so this does not go through useResource and its sign-in redirect.
const usePublicNotice = (path: string) => {
  const [state, setState] = useState<NoticeState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stale = false;
    api
      .get<PublicNoticeView>(path)
      .then((view) => {
        if (!stale) setState({ status: 'ready', view });
      })
      .catch((error: unknown) => {
        if (stale) return;
        const missing = error instanceof ApiError && error.status === 404;
        setState({ status: missing ? 'missing' : 'error', message: toErrorMessage(error) });
      });
    return () => {
      stale = true;
    };
  }, [path, attempt]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((value) => value + 1);
  }, []);

  return { state, reload };
};

export { usePublicNotice };
