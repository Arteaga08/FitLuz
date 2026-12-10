import type { ApiResponse } from '@app/shared';
import { messages } from '@/lib/messages/es-MX';

// Browser calls to the API, always on the web's own origin (see next.config.ts).
const BASE = '/api/v1';
const REFRESH_PATH = '/auth/refresh';
// On these a 401 means wrong credentials or no session at all: refreshing would not help.
// The patient portal has its own session and refresh route.
const WITHOUT_REFRESH = ['/auth/login', '/auth/2fa/', '/auth/refresh', '/auth/logout', '/portal/'];

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const send = async (method: string, path: string, body?: unknown): Promise<Response> => {
  const init: RequestInit = { method, credentials: 'same-origin' };
  if (body !== undefined) {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  try {
    return await fetch(`${BASE}${path}`, init);
  } catch {
    throw new ApiError(messages.errors.offline, 0);
  }
};

const read = async <T>(response: Response): Promise<T> => {
  const envelope = (await response.json().catch(() => null)) as ApiResponse<T> | null;
  if (response.ok && envelope) return envelope.data as T;
  // The API writes its 4xx messages for the user. Server failures and the origin check are not for her eyes.
  const readable = response.status < 500 && response.status !== 403 && envelope?.message;
  throw new ApiError(readable || messages.errors.generic, response.status);
};

// A refresh token works once: using it twice closes the session. Calls in this tab share one request,
// and the lock makes other tabs wait, so they send the cookie that the first one received.
let pendingRefresh: Promise<void> | null = null;

const refresh = async (): Promise<void> => {
  const run = async () => read<void>(await send('POST', REFRESH_PATH));
  if (!navigator.locks) return run();
  await navigator.locks.request('owner-session-refresh', run);
};

const refreshSession = (): Promise<void> => {
  pendingRefresh ??= refresh().finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
};

const request = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  const response = await send(method, path, body);
  if (response.status !== 401 || WITHOUT_REFRESH.some((prefix) => path.startsWith(prefix))) {
    return read<T>(response);
  }
  await refreshSession();
  return read<T>(await send(method, path, body));
};

const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T = void>(path: string, body?: unknown) => request<T>('POST', path, body),
};

const toErrorMessage = (error: unknown): string => (error instanceof ApiError ? error.message : messages.errors.generic);

export { api, ApiError, refreshSession, toErrorMessage };
