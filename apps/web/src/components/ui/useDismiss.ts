'use client';

import { useEffect, type RefObject } from 'react';

// Closes a popup when the pointer goes down anywhere outside of it.
const useDismiss = (ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) => {
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [ref, open, close]);
};

export { useDismiss };
