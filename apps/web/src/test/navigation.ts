import { vi } from 'vitest';

// One router object, like Next's: effects that depend on it must not run again on every render.
const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };

export { router };
