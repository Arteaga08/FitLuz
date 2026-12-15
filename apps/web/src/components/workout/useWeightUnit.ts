'use client';

import { useCallback, useState } from 'react';
import type { WeightUnit } from '@/lib/workout/weightUnit';

const STORAGE_KEY = 'fitluz:weight-unit';

const read = (): WeightUnit => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'lb' ? 'lb' : 'kg';
  } catch {
    return 'kg';
  }
};

// The unit she trains with is remembered on this device; it never reaches the server.
const useWeightUnit = () => {
  const [unit, setUnit] = useState<WeightUnit>(read);
  const toggle = useCallback(() => {
    setUnit((current) => {
      const next = current === 'kg' ? 'lb' : 'kg';
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Private mode: the choice lasts until she leaves the page.
      }
      return next;
    });
  }, []);
  return { unit, toggle };
};

export { useWeightUnit };
