import type { CalendarLabelDto, SettingsDto, TelegramStatusDto } from '@app/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountButton } from '@/components/shell/AccountButton';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { failure, success } from '@/test/apiResponses';
import { router } from '@/test/navigation';

vi.mock('next/navigation', async () => {
  const { router: mocked, useSearchParams } = await import('@/test/navigation');
  return { useRouter: () => mocked, useSearchParams };
});

const settings: SettingsDto = {
  practitionerName: 'Laura',
  clinicName: 'Consultorio Luz',
  primaryColor: null,
  defaultFeeCents: 70000,
  waMessageTemplate: '',
  dailyDigestHour: 7,
  appointmentLeadMinutes: 30,
  logo: null,
  theme: 'ultravioleta',
};

const label = (id: string, name: string, active = true): CalendarLabelDto => ({ id, name, color: '#2563EB', active, isCustom: false });

let labels: CalendarLabelDto[];
let telegram: TelegramStatusDto;
let notices: { version: number; hash: string; publishedAt: string }[];
const fetchMock = vi.fn();
const sent = () => fetchMock.mock.calls.filter(([, init]) => init?.method && init.method !== 'GET').map(([url, init]) => [String(url), init.method, init.body]);

const openPanel = async (row: string) => {
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <AccountButton account={{ clinicName: 'Consultorio Luz', email: 'luz@consultorio.mx', twoFactorEnabled: true }} />
    </ToastProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Tu cuenta' }));
  await user.click(screen.getByRole('button', { name: 'Ajustes' }));
  await screen.findByLabelText('Tu nombre');
  await user.click(screen.getByRole('button', { name: new RegExp(row) }));
  return { user, panel: within(await screen.findByRole('dialog', { name: row })) };
};

beforeEach(() => {
  fetchMock.mockReset();
  router.refresh.mockReset();
  labels = [label('1', 'Consulta'), label('2', 'Seguimiento', false)];
  telegram = { configured: true, linked: false, linkedAt: null };
  notices = [{ version: 2, hash: 'h', publishedAt: '2026-12-01T18:00:00.000Z' }];
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api/v1', '');
    const method = init?.method ?? 'GET';
    if (path.startsWith('/calendar-labels') && method === 'GET') return success(labels);
    if (path.startsWith('/calendar-labels')) return success(label('9', 'Nueva'));
    if (path === '/telegram' && method === 'GET') return success(telegram);
    if (path === '/telegram/link' && method === 'POST') return success({ url: 'https://t.me/bot?start=abc', expiresAt: '2026-12-11T20:00:00.000Z' });
    if (path === '/telegram/link') return success();
    if (path === '/privacy-notices' && method === 'GET') return success(notices);
    if (path === '/privacy-notices') return success({ version: 3 });
    if (path === '/public/privacy-notice') return success({ clinicName: 'x', notice: { version: 2, text: 'a'.repeat(60), publishedAt: '2026-12-01T18:00:00.000Z' } });
    if (method === 'PATCH') return success({ ...settings, ...JSON.parse(String(init?.body)) });
    return success(settings);
  });
  vi.stubGlobal('fetch', fetchMock);
});

describe('agenda labels', () => {
  it('lists the active ones and the archived ones', async () => {
    const { panel } = await openPanel('Etiquetas de la agenda');
    expect(await panel.findByRole('button', { name: 'Editar Consulta' })).toBeInTheDocument();
    expect(panel.getByText('Archivada')).toBeInTheDocument();
  });

  it('creates one with the chosen color', async () => {
    const { user, panel } = await openPanel('Etiquetas de la agenda');
    await user.click(await panel.findByRole('button', { name: 'Nueva etiqueta' }));
    await user.type(panel.getByLabelText('Nombre'), ' Revisión ');
    await user.click(panel.getByRole('button', { name: 'Verde' }));
    await user.click(panel.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(sent()).toEqual([['/api/v1/calendar-labels', 'POST', JSON.stringify({ name: 'Revisión', color: '#16A34A' })]]));
  });

  it('does not repeat a name, next to the field', async () => {
    const { user, panel } = await openPanel('Etiquetas de la agenda');
    await user.click(await panel.findByRole('button', { name: 'Nueva etiqueta' }));
    await user.type(panel.getByLabelText('Nombre'), 'seguimiento');
    await user.click(panel.getByRole('button', { name: 'Guardar' }));
    expect(await panel.findByText('Ya tienes una etiqueta con ese nombre.')).toBeInTheDocument();
    expect(sent()).toEqual([]);
  });

  it('archives a label', async () => {
    const { user, panel } = await openPanel('Etiquetas de la agenda');
    await user.click(await panel.findByRole('button', { name: 'Editar Consulta' }));
    await user.click(panel.getByRole('button', { name: 'Archivar' }));
    await waitFor(() => expect(sent()).toEqual([['/api/v1/calendar-labels/1', 'PATCH', JSON.stringify({ active: false })]]));
  });
});

describe('telegram', () => {
  it('says it is not set up and hides the schedules', async () => {
    telegram = { configured: false, linked: false, linkedAt: null };
    const { panel } = await openPanel('Recordatorios por Telegram');
    expect(await panel.findByText('Sin activar')).toBeInTheDocument();
    expect(panel.queryByText('Resumen del día')).not.toBeInTheDocument();
  });

  it('gives the link and checks it afterwards', async () => {
    const { user, panel } = await openPanel('Recordatorios por Telegram');
    await user.click(await panel.findByRole('button', { name: 'Vincular mi Telegram' }));
    expect(await panel.findByRole('link', { name: 'Abrir Telegram' })).toHaveAttribute('href', 'https://t.me/bot?start=abc');
    await user.click(panel.getByRole('button', { name: 'Ya lo hice' }));
    expect(await panel.findByText('Todavía no vemos tu Telegram. Toca Iniciar en el chat y vuelve a intentar.')).toBeInTheDocument();
  });

  it('asks before unlinking', async () => {
    telegram = { configured: true, linked: true, linkedAt: '2026-12-03T18:00:00.000Z' };
    const { user, panel } = await openPanel('Recordatorios por Telegram');
    expect(await panel.findByText('Vinculado desde el 3 de diciembre de 2026')).toBeInTheDocument();
    await user.click(panel.getByRole('button', { name: 'Desvincular' }));
    expect(sent()).toEqual([]);
    const ask = within(await screen.findByRole('dialog', { name: '¿Desvincular Telegram?' }));
    await user.click(ask.getByRole('button', { name: 'Desvincular' }));
    await waitFor(() => expect(sent()).toEqual([['/api/v1/telegram/link', 'DELETE', undefined]]));
  });

  it('saves the schedules that changed', async () => {
    const { user, panel } = await openPanel('Recordatorios por Telegram');
    await user.click(await panel.findByRole('button', { name: /Resumen del día/ }));
    await user.click(screen.getByRole('option', { name: '09:00' }));
    await user.click(panel.getByRole('button', { name: 'Guardar horarios' }));
    await waitFor(() => expect(sent()).toEqual([['/api/v1/settings', 'PATCH', JSON.stringify({ dailyDigestHour: 9 })]]));
  });
});

describe('privacy notice', () => {
  it('shows the version and date, and the text on request', async () => {
    const { user, panel } = await openPanel('Aviso de privacidad');
    expect(await panel.findByText('Versión 2')).toBeInTheDocument();
    expect(panel.getByText('Publicada el 1 de diciembre de 2026')).toBeInTheDocument();
    await user.click(panel.getByRole('button', { name: 'Ver aviso' }));
    expect(await panel.findByText('a'.repeat(60))).toBeInTheDocument();
  });

  it('says there is none yet', async () => {
    notices = [];
    const { panel } = await openPanel('Aviso de privacidad');
    expect(await panel.findByText(/Todavía no publicas tu aviso/)).toBeInTheDocument();
    expect(panel.getByRole('button', { name: 'Publicar aviso' })).toBeInTheDocument();
  });

  it('refuses a short text, then warns before publishing', async () => {
    const { user, panel } = await openPanel('Aviso de privacidad');
    await user.click(await panel.findByRole('button', { name: 'Publicar versión nueva' }));
    const field = await panel.findByLabelText('Texto del aviso');
    await user.clear(field);
    await user.type(field, 'corto');
    await user.click(panel.getByRole('button', { name: 'Publicar' }));
    expect(await panel.findByText('El aviso es muy corto: escribe al menos 50 caracteres.')).toBeInTheDocument();
    await user.clear(field);
    await user.type(field, 'b'.repeat(60));
    await user.click(panel.getByRole('button', { name: 'Publicar' }));
    const ask = within(await screen.findByRole('dialog', { name: '¿Publicar la versión 3?' }));
    expect(ask.getByText(/Todos tus pacientes tendrán que volver a aceptarlo\./)).toBeInTheDocument();
    expect(sent()).toEqual([]);
    await user.click(ask.getByRole('button', { name: 'Publicar' }));
    await waitFor(() => expect(sent()).toEqual([['/api/v1/privacy-notices', 'POST', JSON.stringify({ text: 'b'.repeat(60) })]]));
  });

  it('shows a refusal of the API inside the confirmation', async () => {
    const { user, panel } = await openPanel('Aviso de privacidad');
    await user.click(await panel.findByRole('button', { name: 'Publicar versión nueva' }));
    const field = await panel.findByLabelText('Texto del aviso');
    await user.click(panel.getByRole('button', { name: 'Publicar' }));
    expect(field).toHaveValue('a'.repeat(60));
    const ask = within(await screen.findByRole('dialog', { name: '¿Publicar la versión 3?' }));
    fetchMock.mockImplementation(async () => failure(409, 'Ese texto ya es el aviso vigente.'));
    await user.click(ask.getByRole('button', { name: 'Publicar' }));
    expect(await ask.findByText('Ese texto ya es el aviso vigente.')).toBeInTheDocument();
  });
});
