import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountButton } from './AccountButton';
import { OwnerDock } from './OwnerDock';
import { OwnerHeader } from './OwnerHeader';
import { PatientDock } from './PatientDock';

const navigation = vi.hoisted(() => ({ pathname: '/inicio' }));
vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }));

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

    for (const name of [/Nueva cita/, /Nuevo pendiente/, /Nuevo paciente/]) {
      expect(menu.getByRole('button', { name })).toBeDisabled();
    }
    expect(menu.getByRole('link', { name: /Empezar entrenamiento/ })).toHaveAttribute('href', '/libreta');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('titles the Libreta section "Tu libreta" without a subtitle', () => {
    navigation.pathname = '/libreta';
    render(<OwnerHeader />);

    expect(screen.getByRole('heading', { level: 1, name: 'Tu libreta' })).toBeInTheDocument();
    expect(screen.queryByTestId('section-subtitle')).not.toBeInTheDocument();
  });

  it('opens the account panel', async () => {
    const user = userEvent.setup();
    render(<AccountButton />);

    await user.click(screen.getByRole('button', { name: 'Tu cuenta' }));
    const panel = within(screen.getByRole('dialog', { name: 'Tu consultorio' }));

    expect(panel.getByText('Verificación en dos pasos: activada')).toBeInTheDocument();
    expect(panel.getByText('Para cambiar tu contraseña, escríbele a soporte.')).toBeInTheDocument();

    await user.click(panel.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
    expect(screen.getByText('Hoy')).not.toHaveClass('sr-only');
  });

  it('does not keep "Hoy" marked on other sections', () => {
    navigation.pathname = '/mi-libreta/semana';
    render(<PatientDock />);

    expect(currentLinks()).toHaveLength(1);
    expect(currentLinks()[0]).toHaveAccessibleName('Semana');
  });
});
