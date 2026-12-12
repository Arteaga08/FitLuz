import type { SettingsDto } from '@app/shared';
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
  waMessageTemplate: 'Hola {nombre}, te espero el {fecha}',
  dailyDigestHour: 7,
  appointmentLeadMinutes: 30,
  logo: null,
  theme: 'ultravioleta',
};

const fetchMock = vi.fn();
const sent = () =>
  fetchMock.mock.calls.filter(([, init]) => init?.method && init.method !== 'GET').map(([url, init]) => [String(url), init.method, init.body]);

const open = async (twoFactorEnabled = true) => {
  // The picker filters by type, but a browser lets her pick "all files" anyway.
  const user = userEvent.setup({ applyAccept: false });
  render(
    <ToastProvider>
      <AccountButton account={{ clinicName: 'Consultorio Luz', email: 'luz@consultorio.mx', twoFactorEnabled }} />
    </ToastProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Tu cuenta' }));
  return user;
};

const openSettings = async () => {
  const user = await open();
  await user.click(screen.getByRole('button', { name: 'Ajustes' }));
  const dialog = await screen.findByRole('dialog', { name: 'Ajustes' });
  await within(dialog).findByLabelText('Tu nombre');
  return { user, dialog: within(dialog) };
};

beforeEach(() => {
  fetchMock.mockReset();
  router.refresh.mockReset();
  fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') return success({ ...settings, ...JSON.parse(String(init.body)) });
    return success(settings);
  });
  vi.stubGlobal('fetch', fetchMock);
});

describe('account', () => {
  it('says when the two step check is not active', async () => {
    await open(false);
    expect(screen.getByText('Verificación en dos pasos: sin activar')).toBeInTheDocument();
  });

  it('opens the settings from "Ajustes"', async () => {
    const { dialog } = await openSettings();
    expect(dialog.getByLabelText('Nombre del consultorio')).toHaveValue('Consultorio Luz');
    expect(dialog.getByLabelText('Cuota por consulta (pesos)')).toHaveValue('700');
    expect(dialog.getByLabelText('Resto del mensaje')).toHaveValue('te espero el {fecha}');
  });
});

describe('general settings', () => {
  it('saves only what changed, refreshes the shell and closes', async () => {
    const { user, dialog } = await openSettings();
    const fee = dialog.getByLabelText('Cuota por consulta (pesos)');
    await user.clear(fee);
    await user.type(fee, '850');
    await user.click(dialog.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(sent()).toEqual([['/api/v1/settings', 'PATCH', JSON.stringify({ defaultFeeCents: 85000 })]]);
    expect(screen.queryByRole('dialog', { name: 'Ajustes' })).not.toBeInTheDocument();
    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument();
  });

  it('puts the fixed greeting back in front of her message', async () => {
    const { user, dialog } = await openSettings();
    const message = dialog.getByLabelText('Resto del mensaje');
    await user.clear(message);
    await user.type(message, 'nos vemos');
    await user.click(dialog.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(sent()).toHaveLength(1));
    expect(sent()[0]![2]).toBe(JSON.stringify({ waMessageTemplate: 'Hola {nombre}, nos vemos' }));
  });

  it('tells her next to the fee when it is not a number, and sends nothing', async () => {
    const { user, dialog } = await openSettings();
    const fee = dialog.getByLabelText('Cuota por consulta (pesos)');
    await user.clear(fee);
    await user.type(fee, 'mucho');
    await user.click(dialog.getByRole('button', { name: 'Guardar cambios' }));
    expect(await dialog.findByText('Escribe la cuota en pesos. Pon 0 si no cobras.')).toBeInTheDocument();
    expect(sent()).toEqual([]);
    await user.clear(fee);
    await user.type(fee, '9');
    expect(dialog.queryByText('Escribe la cuota en pesos. Pon 0 si no cobras.')).not.toBeInTheDocument();
  });

  it('closes without asking the API when nothing changed', async () => {
    const { user, dialog } = await openSettings();
    await user.click(dialog.getByRole('button', { name: 'Guardar cambios' }));
    expect(screen.queryByRole('dialog', { name: 'Ajustes' })).not.toBeInTheDocument();
    expect(sent()).toEqual([]);
  });

  it('keeps the form open and says what happened when the API refuses', async () => {
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === 'PATCH' ? failure(400, 'El mensaje tiene que empezar con "Hola {nombre},".') : success(settings),
    );
    const { user, dialog } = await openSettings();
    await user.type(dialog.getByLabelText('Nombre del consultorio'), ' 2');
    await user.click(dialog.getByRole('button', { name: 'Guardar cambios' }));
    expect(await dialog.findByText('El mensaje tiene que empezar con "Hola {nombre},".')).toBeInTheDocument();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('offers the theme color and the brand colors, and saves the one she picks', async () => {
    const { user, dialog } = await openSettings();
    expect(dialog.getByRole('button', { name: 'Color del tema' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(dialog.getByRole('button', { name: 'Azul' }));
    expect(dialog.getByRole('button', { name: 'Azul' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.style.getPropertyValue('--brand')).toBe('#175EE8');
    await user.click(dialog.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(sent()).toHaveLength(1));
    expect(sent()[0]![2]).toBe(JSON.stringify({ primaryColor: '#175EE8' }));
  });

  it('puts the saved color back when she closes without saving', async () => {
    const { user, dialog } = await openSettings();
    await user.click(dialog.getByRole('button', { name: 'Rosa' }));
    await user.click(dialog.getByRole('button', { name: 'Cancelar' }));
    expect(document.documentElement.style.getPropertyValue('--brand')).toBe('');
  });
});

describe('theme', () => {
  const marker = () => document.querySelector<HTMLElement>('[data-owner-theme]')!;

  it('offers the three themes, shows the one she is on and saves another', async () => {
    document.body.insertAdjacentHTML('beforeend', '<span id="marker" hidden data-owner-theme="ultravioleta"></span>');
    const { user, dialog } = await openSettings();
    expect(dialog.getByRole('button', { name: 'Tema Ultravioleta' })).toHaveAttribute('aria-pressed', 'true');
    for (const name of ['Carmín', 'Tiza']) expect(dialog.getByRole('button', { name: `Tema ${name}` })).toHaveAttribute('aria-pressed', 'false');

    await user.click(dialog.getByRole('button', { name: 'Tema Tiza' }));
    expect(dialog.getByRole('button', { name: 'Tema Tiza' })).toHaveAttribute('aria-pressed', 'true');
    expect(marker().dataset.ownerTheme).toBe('tiza');
    await user.click(dialog.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(sent()).toHaveLength(1));
    expect(sent()[0]![2]).toBe(JSON.stringify({ theme: 'tiza' }));
    document.getElementById('marker')?.remove();
  });

  it('puts the saved theme back when she closes without saving', async () => {
    document.body.insertAdjacentHTML('beforeend', '<span id="marker" hidden data-owner-theme="ultravioleta"></span>');
    const { user, dialog } = await openSettings();
    await user.click(dialog.getByRole('button', { name: 'Tema Carmín' }));
    expect(marker().dataset.ownerTheme).toBe('carmin');
    await user.click(dialog.getByRole('button', { name: 'Cancelar' }));
    expect(marker().dataset.ownerTheme).toBe('ultravioleta');
    document.getElementById('marker')?.remove();
  });

  it('shows the colors of the theme she picked', async () => {
    const { user, dialog } = await openSettings();
    await user.click(dialog.getByRole('button', { name: 'Tema Tiza' }));
    expect(dialog.getByRole('button', { name: 'Color del tema' })).toHaveAttribute('aria-pressed', 'true');
    expect(dialog.getAllByRole('button', { name: /^(Violeta|Azul|Carmín|Rosa|Naranja|Cian)$/ })).toHaveLength(6);
  });
});

describe('logo', () => {
  const picture = (type: string, size = 100) => new File([new Uint8Array(size)], 'logo', { type });

  it('refuses a file that is not an image before sending it', async () => {
    const { user, dialog } = await openSettings();
    await user.upload(dialog.getByLabelText(/Subir logo/), picture('application/pdf'));
    expect(await dialog.findByText('El logo tiene que ser JPG, PNG o WebP de máximo 2 MB.')).toBeInTheDocument();
    expect(sent()).toEqual([]);
  });

  it('uploads it right away and can take it off', async () => {
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') return success({ ...settings, logo: 'https://img.example/logo.png' });
      if (init?.method === 'DELETE') return success(settings);
      return success(settings);
    });
    const { user, dialog } = await openSettings();
    await user.upload(dialog.getByLabelText(/Subir logo/), picture('image/png'));
    expect(await dialog.findByRole('img', { name: 'Tu logo' })).toBeInTheDocument();
    expect(sent().map(([url, method]) => [url, method])).toEqual([['/api/v1/settings/logo', 'PUT']]);

    await user.click(dialog.getByRole('button', { name: 'Quitar' }));
    await waitFor(() => expect(dialog.queryByRole('img', { name: 'Tu logo' })).not.toBeInTheDocument());
    expect(sent().at(-1)!.slice(0, 2)).toEqual(['/api/v1/settings/logo', 'DELETE']);
  });

  it('explains it when the upload fails', async () => {
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === 'PUT' ? failure(502, 'boom') : success(settings),
    );
    const { user, dialog } = await openSettings();
    await user.upload(dialog.getByLabelText(/Subir logo/), picture('image/png'));
    expect(await dialog.findByText('No pudimos subir el logo, intenta de nuevo.')).toBeInTheDocument();
  });
});
