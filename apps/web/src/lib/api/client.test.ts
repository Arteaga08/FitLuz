import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, refreshSession } from './client';

const reply = (status: number, body: unknown) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
const ok = (data?: unknown) => reply(200, { status: 'success', message: 'OK', data });
const fail = (status: number, message: string) => reply(status, { status: 'error', message });

const fetchMock = vi.fn<typeof fetch>();
const calledPaths = () => fetchMock.mock.calls.map(([url]) => String(url));

beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe('api client', () => {
  it('calls the same origin and returns the data of the envelope', async () => {
    fetchMock.mockResolvedValueOnce(ok({ next: 'verify' }));

    await expect(api.post('/auth/login', { email: 'a@b.mx' })).resolves.toEqual({ next: 'verify' });

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: '{"email":"a@b.mx"}',
    });
  });

  it('sends a file as it is, so the browser writes the multipart header', async () => {
    fetchMock.mockResolvedValueOnce(ok({ id: '1' }));
    const body = new FormData();
    body.append('image', new Blob(['x'], { type: 'image/png' }), 'x.png');

    await expect(api.upload('/exercises/1/image', body)).resolves.toEqual({ id: '1' });

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/exercises/1/image', {
      method: 'PUT',
      credentials: 'same-origin',
      body,
    });
  });

  it.each([
    [401, 'Correo o contraseña incorrectos.'],
    [429, 'Demasiados intentos fallidos. Espera 15 minutos e intenta de nuevo.'],
  ])('keeps the plain message of a %i', async (status, message) => {
    fetchMock.mockResolvedValueOnce(fail(status, message));

    await expect(api.post('/auth/login')).rejects.toMatchObject({ status, message });
  });

  it.each([
    ['a 500', () => fail(500, 'MongoServerError: boom')],
    ['a 403', () => fail(403, 'No pudimos verificar el origen de la solicitud.')],
    ['a body that is not the envelope', () => reply(404, '<html>')],
  ])('never shows the raw text of %s', async (_name, response) => {
    fetchMock.mockResolvedValueOnce(response());

    await expect(api.post('/auth/login')).rejects.toMatchObject({
      message: 'Algo salió mal de nuestro lado. Intenta de nuevo.',
    });
  });

  it('explains a network failure', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(api.get('/settings')).rejects.toMatchObject({
      status: 0,
      message: 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.',
    });
  });

  it('refreshes once after a 401 and repeats the request', async () => {
    fetchMock.mockResolvedValueOnce(fail(401, 'x')).mockResolvedValueOnce(ok()).mockResolvedValueOnce(ok({ id: '1' }));

    await expect(api.get('/settings')).resolves.toEqual({ id: '1' });

    expect(calledPaths()).toEqual(['/api/v1/settings', '/api/v1/auth/refresh', '/api/v1/settings']);
  });

  it('does not retry a second time', async () => {
    fetchMock
      .mockResolvedValueOnce(fail(401, 'x'))
      .mockResolvedValueOnce(ok())
      .mockResolvedValueOnce(fail(401, 'Inicia sesión para continuar.'));

    await expect(api.get('/settings')).rejects.toBeInstanceOf(ApiError);

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it.each(['/auth/login', '/auth/2fa/verify', '/auth/logout', '/portal/login', '/portal/invitations/x/accept'])('does not refresh for %s', async (path) => {
    fetchMock.mockResolvedValueOnce(fail(401, 'x'));

    await expect(api.post(path)).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('renews the patient session on its own route', async () => {
    fetchMock.mockResolvedValueOnce(fail(401, 'x')).mockResolvedValueOnce(ok()).mockResolvedValueOnce(ok({ firstName: 'Ana' }));

    await expect(api.get('/portal/me')).resolves.toEqual({ firstName: 'Ana' });

    expect(calledPaths()).toEqual(['/api/v1/portal/me', '/api/v1/portal/refresh', '/api/v1/portal/me']);
  });

  // The API revokes the whole session when a refresh token is used twice.
  it('shares one refresh between simultaneous callers', async () => {
    fetchMock.mockImplementation(async () => ok());

    await Promise.all([refreshSession(), refreshSession()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await refreshSession();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
