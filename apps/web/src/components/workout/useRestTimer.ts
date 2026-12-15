'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_REST_SECONDS, REST_STEP_SECONDS, adjustSeconds } from '@/lib/workout/restTimer';

type Phase = 'idle' | 'running' | 'done';

// The end is a moment, not a count: a tab in the background still shows the right time when it comes back.
const useRestTimer = () => {
  const [phase, setPhase] = useState<Phase>('idle');
  const [seconds, setSeconds] = useState(DEFAULT_REST_SECONDS);
  const endsAt = useRef(0);

  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt.current - Date.now()) / 1000));
      setSeconds(left);
      if (left === 0) setPhase('done');
    }, 250);
    return () => window.clearInterval(id);
  }, [phase]);

  const start = useCallback((total: number) => {
    // A rest of 0 is a superset: nothing to wait for.
    if (total <= 0) return;
    endsAt.current = Date.now() + total * 1000;
    setSeconds(total);
    setPhase('running');
  }, []);

  const adjust = useCallback(
    (direction: 1 | -1) => {
      const delta = direction * REST_STEP_SECONDS;
      if (phase === 'running') {
        endsAt.current = Math.max(Date.now(), endsAt.current + delta * 1000);
        setSeconds((current) => adjustSeconds(current, delta));
        return;
      }
      setSeconds((current) => adjustSeconds(current, delta));
      setPhase('idle');
    },
    [phase],
  );

  // Skipping goes back to waiting for the next ✓, with the default rest ready.
  const skip = useCallback(() => {
    setPhase('idle');
    setSeconds(DEFAULT_REST_SECONDS);
  }, []);

  return { phase, seconds, start, adjust, skip };
};

export { useRestTimer };
