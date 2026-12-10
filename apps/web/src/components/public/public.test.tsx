import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { failure, success } from '@/test/apiResponses';
import nextConfig from '../../../next.config';
import { ConsentScreen } from './ConsentScreen';
import { PrivacyNoticeScreen } from './PrivacyNoticeScreen';

const view = {
  clinicName: 'Consultorio Prueba',
  notice: { version: 2, text: 'Primera línea.\nSegunda <b>línea</b>.', publishedAt: '2026-11-03T18:00:00.000Z' },
};

const fetchMock = vi.fn();
const answer = (...responses: Response[]) => {
  fetchMock.mockReset();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  vi.stubGlobal('fetch', fetchMock);
};

afterEach(() => vi.unstubAllGlobals());

describe('privacy notice page', () => {
  it('shows the published text as plain text', async () => {
    answer(success(view));
    render(<PrivacyNoticeScreen />);

    expect(await screen.findByText(/Segunda <b>línea<\/b>\./)).toBeInTheDocument();
    expect(screen.getByText('Consultorio Prueba')).toBeInTheDocument();
    expect(screen.getByText('Versión 2, publicada el 3 de noviembre de 2026')).toBeInTheDocument();
  });

  it('says there is none yet', async () => {
    answer(failure(404, 'Todavía no hay un aviso de privacidad publicado.'));
    render(<PrivacyNoticeScreen />);

    expect(await screen.findByText('Todavía no hay un aviso de privacidad publicado.')).toBeInTheDocument();
  });
});

describe('consent page', () => {
  it('starts unchecked and cannot be sent until she checks the box', async () => {
    answer(success(view), success());
    const user = userEvent.setup();
    render(<ConsentScreen token="abc" />);

    const box = await screen.findByRole('checkbox');
    expect(box).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Aceptar' })).toBeDisabled();

    await user.click(box);
    await user.click(screen.getByRole('button', { name: 'Aceptar' }));

    expect(await screen.findByText('Gracias, registramos tu consentimiento.')).toBeInTheDocument();
    const [path, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(path).toBe('/api/v1/public/consent/abc');
    expect(JSON.parse(String(init.body))).toEqual({ noticeVersion: 2 });
  });

  it('says the link no longer works', async () => {
    answer(failure(404, 'Este enlace no es válido o ya venció.'));
    render(<ConsentScreen token="viejo" />);

    expect(await screen.findByText('Este enlace ya no sirve')).toBeInTheDocument();
  });

  it('asks to read the new version, with the box unchecked again, when the notice changed', async () => {
    answer(
      success(view),
      failure(409, 'El aviso cambió. Recarga la página para leer la versión vigente.'),
      success({ ...view, notice: { ...view.notice, version: 3 } }),
    );
    const user = userEvent.setup();
    render(<ConsentScreen token="abc" />);

    await user.click(await screen.findByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Aceptar' }));
    await user.click(await screen.findByRole('button', { name: 'Leer la versión nueva' }));

    expect(await screen.findByRole('checkbox')).not.toBeChecked();
    expect(screen.getByText(/Versión 3/)).toBeInTheDocument();
  });
});

describe('referrer', () => {
  it.each(['/consentimiento/:token', '/mi-libreta/invitacion/:token'])('is never sent from %s', async (source) => {
    const headers = await nextConfig.headers!();

    expect(headers.find((entry) => entry.source === source)?.headers).toContainEqual({
      key: 'Referrer-Policy',
      value: 'no-referrer',
    });
  });
});
