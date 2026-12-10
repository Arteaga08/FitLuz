import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { failure, success } from '@/test/apiResponses';
import { AccountButton } from './AccountButton';
import { OwnerDock } from './OwnerDock';
import { OwnerHeader } from './OwnerHeader';
import { PatientDock } from './PatientDock';
import { leaveTo } from '@/lib/navigation/leaveTo';

const navigation = vi.hoisted(() => ({ pathname: '/inicio' }));
vi.mock('@/lib/navigation/leaveTo', () => ({ leaveTo: vi.fn() }));
vi.mock('next/navigation', async () => {
  const { router } = await import('@/test/navigation');
  return { usePathname: () => navigation.pathname, useRouter: () => router };
});

const account = { clinicName: 'Consultorio Prueba', email: 'luz@consultorio.mx' };

const currentLinks = () =>
  screen.getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page');

describe('owner shell', () => {
  beforeEach(() => {
    navigation.pathname = '/inicio';
  });

  it('lists the five sections and marks only the current one', () => {
    navigation.pathname = '/agenda';
    render(<OwnerDock />);

    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Inicio',
      'Pacientes',
      'Agenda',
      'Libreta',
      'Biblioteca',
    ]);
    expect(currentLinks()).toHaveLength(1);
    expect(currentLinks()[0]).toHaveAccessibleName('Agenda');
  });

  it('shows only icons, so the "+" never moves between sections', () => {
    render(<OwnerDock />);

    for (const link of screen.getAllByRole('link')) {
      expect(link.querySelector('span')).toHaveClass('sr-only');
    }
  });

  it('keeps the section marked on its inner routes', () => {
    navigation.pathname = '/pacientes/123';
    render(<OwnerDock />);

    expect(currentLinks()[0]).toHaveAccessibleName('Pacientes');
  });

  it('opens the "+" menu with its four choices and closes it with Escape', async () => {
    const user = userEvent.setup();
    render(<OwnerDock />);

    await user.click(screen.getByRole('button', { name: 'Agregar' }));
    const menu = within(screen.getByRole('dialog', { name: 'Agregar' }));

    for (const name of [/Nueva cita/, /Nuevo pendiente/]) {
      expect(menu.getByRole('button', { name })).toBeDisabled();
    }
    expect(menu.getByRole('button', { name: /Nuevo paciente/ })).toBeEnabled();
    expect(menu.getByRole('link', { name: /Empezar entrenamiento/ })).toHaveAttribute('href', '/libreta');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('titles the Libreta section "Tu libreta" without a subtitle', () => {
    navigation.pathname = '/libreta';
    render(<OwnerHeader account={account} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Tu libreta' })).toBeInTheDocument();
    expect(screen.queryByTestId('section-subtitle')).not.toBeInTheDocument();
  });

  const openAccount = async (data = account) => {
    const user = userEvent.setup();
    render(<AccountButton account={data} />);
    await user.click(screen.getByRole('button', { name: 'Tu cuenta' }));
    return user;
  };

  it('opens the account panel with her clinic and email', async () => {
    const user = await openAccount();
    const panel = within(screen.getByRole('dialog', { name: 'Consultorio Prueba' }));

    expect(panel.getByText('luz@consultorio.mx')).toBeInTheDocument();
    expect(panel.getByText('Verificación en dos pasos: activada')).toBeInTheDocument();
    expect(panel.getByText('Para cambiar tu contraseña, escríbele a soporte.')).toBeInTheDocument();

    await user.click(panel.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('has a title while the clinic has no name', async () => {
    await openAccount({ ...account, clinicName: '' });

    expect(screen.getByRole('dialog', { name: 'Tu consultorio' })).toBeInTheDocument();
  });

  it('signs out and goes to the login', async () => {
    const fetchMock = vi.fn(async () => success());
    vi.stubGlobal('fetch', fetchMock);
    const user = await openAccount();

    await user.click(screen.getByRole('button', { name: 'Salir' }));

    await waitFor(() => expect(leaveTo).toHaveBeenCalledWith('/entrar'));
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/logout', expect.objectContaining({ method: 'POST' }));
    vi.unstubAllGlobals();
  });

  it('says so when it cannot sign out, and stays', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => failure(500, 'boom')));
    vi.mocked(leaveTo).mockClear();
    const user = await openAccount();

    await user.click(screen.getByRole('button', { name: 'Salir' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cerrar tu sesión. Intenta de nuevo.');
    expect(leaveTo).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('patient shell', () => {
  it('lists its five sections without a "+"', () => {
    navigation.pathname = '/mi-libreta';
    render(<PatientDock />);

    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Hoy',
      'Semana',
      'Historial',
      'Mi plan',
      'Mi resumen',
    ]);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    // Icons only: the names are for screen readers.
    expect(screen.getByText('Hoy')).toHaveClass('sr-only');
  });

  it('does not keep "Hoy" marked on other sections', () => {
    navigation.pathname = '/mi-libreta/semana';
    render(<PatientDock />);

    expect(currentLinks()).toHaveLength(1);
    expect(currentLinks()[0]).toHaveAccessibleName('Semana');
  });
});
