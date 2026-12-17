import type { ApiResponse, AuthUser, SettingsDto } from '@app/shared';
import { cookies, headers } from 'next/headers';
import { getApiOrigin } from '@/lib/config';
import { trustedClientHeaders } from '@/lib/security/forwardClient';

// Server only. The access cookie is the only one that reaches the pages; the refresh cookie is scoped to
// the auth routes, so an expired session is restored from the browser (RestoreSession).
const ACCESS_COOKIE = 'access_token';

type OwnerSession = { status: 'signed-out' } | { status: 'signed-in'; user: AuthUser; settings: SettingsDto };

// null = the API does not accept the cookie. Any other failure goes to the error page.
const read = async <T>(path: string, token: string, client: Record<string, string>): Promise<T | null> => {
  const response = await fetch(`${getApiOrigin()}/api/v1${path}`, {
    headers: { cookie: `${ACCESS_COOKIE}=${token}`, ...client },
    cache: 'no-store',
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`API request failed: ${path} (${response.status})`);
  return ((await response.json()) as ApiResponse<T>).data as T;
};

const getOwnerSession = async (): Promise<OwnerSession> => {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return { status: 'signed-out' };
  const client = trustedClientHeaders(await headers());
  const [user, settings] = await Promise.all([
    read<AuthUser>('/auth/me', token, client),
    read<SettingsDto>('/settings', token, client),
  ]);
  if (!user || !settings) return { status: 'signed-out' };
  return { status: 'signed-in', user, settings };
};

export { getOwnerSession };
export type { OwnerSession };
