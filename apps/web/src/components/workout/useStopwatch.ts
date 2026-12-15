'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { STOPWATCH_STEP_SECONDS, adjustedAfter, elapsedSeconds } from '@/lib/workout/stopwatch';

type Active = { exercise: number; set: number };

// The stopwatch of a time set. It is a moment, not a count: a tab in the background still shows the right time when it
// comes back. It cannot be paused: it is adjusted by 15 s and ends with the ✓ of the set. One at a time.
const useStopwatch = () => {
  const [active, setActive] = useState<Active | null>(null);
  const [seconds, setSeconds] = useState(0);
  const startedAt = useRef(0);
  const adjusted = useRef(0);

  useEffect(() => {
    if (active === null) return;
    const id = window.setInterval(() => setSeconds(elapsedSeconds(adjusted.current, startedAt.current, Date.now())), 250);
    return () => window.clearInterval(id);
  }, [active]);

  const start = useCallback((exercise: number, set: number) => {
    startedAt.current = Date.now();
    adjusted.current = 0;
    setSeconds(0);
    setActive({ exercise, set });
  }, []);

  const adjust = useCallback((direction: 1 | -1) => {
    const now = Date.now();
    adjusted.current = adjustedAfter(adjusted.current, startedAt.current, now, direction * STOPWATCH_STEP_SECONDS);
    setSeconds(elapsedSeconds(adjusted.current, startedAt.current, now));
  }, []);

  /** What it reads now; it stops counting. */
  const stop = useCallback((): number => {
    const total = elapsedSeconds(adjusted.current, startedAt.current, Date.now());
    setActive(null);
    return total;
  }, []);

  return { active, seconds, start, adjust, stop };
};

type Stopwatch = ReturnType<typeof useStopwatch>;

export { useStopwatch };
export type { Stopwatch };
