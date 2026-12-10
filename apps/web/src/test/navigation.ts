import { useSyncExternalStore } from 'react';
import { vi } from 'vitest';

// One router object, like Next's: effects that depend on it must not run again on every render.
const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };

// Next keeps useSearchParams in step with window.history; this does the same for the tests.
const listeners = new Set<() => void>();
for (const method of ['pushState', 'replaceState'] as const) {
  if (typeof window === 'undefined') break;
  const original = window.history[method].bind(window.history);
  window.history[method] = (...args: Parameters<History['pushState']>) => {
    original(...args);
    listeners.forEach((listener) => listener());
  };
}

if (typeof window !== 'undefined') window.addEventListener('popstate', () => listeners.forEach((listener) => listener()));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const useSearchParams = () => new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search));

export { router, useSearchParams };
