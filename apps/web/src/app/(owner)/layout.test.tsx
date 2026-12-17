// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RestoreSession } from '@/components/auth/RestoreSession';
import { OwnerShell } from '@/components/shell/OwnerShell';
import { OwnerShellSkeleton } from '@/components/shell/OwnerShellSkeleton';
import { failure, success } from '@/test/apiResponses';
import { getOwnerSession } from '@/lib/api/ownerSession';
import OwnerLayout from './layout';

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined) }),
  headers: async () => new Headers({ 'x-real-ip': '203.0.113.9' }),
}));

const user = { id: '1', email: 'luz@consultorio.mx', twoFactorEnabled: true };
const settings = { clinicName: 'Consultorio', primaryColor: null };
const fetchMock = vi.fn<typeof fetch>();
const api = (me: () => Response, clinic: () => Response = () => success(settings)) =>
  fetchMock.mockImplementation(async (url) => (String(url).endsWith('/auth/me') ? me() : clinic()));

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  jar.set('access_token', 'token');
});
afterEach(() => {
  jar.clear();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('owner guard', () => {
  it('does not call the API without a session cookie', async () => {
    jar.clear();

    await expect(getOwnerSession()).resolves.toEqual({ status: 'signed-out' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reads her account and settings with her cookie and without cache', async () => {
    api(() => success(user));

    await expect(getOwnerSession()).resolves.toEqual({ status: 'signed-in', user, settings });
    expect(fetchMock).toHaveBeenCalledWith('http://127.0.0.1:4000/api/v1/auth/me', {
      headers: { cookie: 'access_token=token' },
      cache: 'no-store',
    });
  });

  it('reads them in the name of the visitor, not of the web server', async () => {
    vi.stubEnv('PROXY_SHARED_SECRET', 'secret');
    api(() => success(user));

    await getOwnerSession();

    for (const [, options] of fetchMock.mock.calls) {
      expect(options?.headers).toMatchObject({ 'x-fitluz-client-ip': '203.0.113.9', 'x-fitluz-proxy-secret': 'secret' });
    }
  });

  it('shows no panel to an expired session, only the restore step', async () => {
    api(
      () => failure(401, 'x'),
      () => failure(401, 'x'),
    );

    const page = await OwnerShell({ children: 'secreto' });

    expect(page.type).toBe(RestoreSession);
    expect(JSON.stringify(page.props)).not.toContain('secreto');
  });

  it('shows a skeleton while her data arrives', () => {
    const layout = OwnerLayout({ children: 'secreto' });

    expect(layout.props.fallback.type).toBe(OwnerShellSkeleton);
    expect(layout.props.children.type).toBe(OwnerShell);
  });

  it('fails to the error page when the API is broken, instead of signing her out', async () => {
    api(() => failure(500, 'boom'));

    await expect(getOwnerSession()).rejects.toThrow();
  });
});
