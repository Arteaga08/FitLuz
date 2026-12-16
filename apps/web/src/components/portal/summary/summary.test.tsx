import type { PortalSummaryDto } from '@app/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { leaveTo } from '@/lib/navigation/leaveTo';
import { failure, success } from '@/test/apiResponses';
import { SummaryPage } from './SummaryPage';

vi.mock('@/lib/navigation/leaveTo', () => ({ leaveTo: vi.fn() }));

const fetchMock = vi.fn<typeof fetch>();

const metrics = { weightKg: null, bodyFatPct: null, visceralFat: null, bmi: null, musclePct: null, basalMetabolismKcal: null, waistCm: null, abdomenCm: null, hipCm: null };
const summary = (overrides: Partial<PortalSummaryDto> = {}): PortalSummaryDto => ({
  firstName: 'Ana',
  goal: 'bajar grasa',
  nextAppointment: { startAt: '2026-12-29T15:00:00.000Z', endAt: null, allDay: false, labelName: 'Seguimiento', status: 'pending_confirmation' },
  lastAppointment: { startAt: '2026-12-01T15:00:00.000Z', endAt: null, allDay: false, labelName: null, status: 'attended' },
  measurements: {
    firstDate: '2026-09-07',
    latestDate: '2026-12-01',
    metrics: { ...metrics, weightKg: { value: 68.4, change: -5.8 }, musclePct: { value: 27.4, change: 1.6 }, hipCm: { value: 98, change: null } },
  },
  training: { from: '2026-11-15', to: '2026-12-14', workouts: 12, exercisesProgressed: 7, exercisesCompared: 10, volumeKg: 28450, timeMinutes: 0 },
  ...overrides,
});

const stub = (data: PortalSummaryDto | 'fails') =>
  fetchMock.mockImplementation(async () => (data === 'fails' ? failure(500, 'x') : success(data)));

beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe('Mi resumen', () => {
  it('shows the greeting, the goal and both appointments', async () => {
    stub(summary());
    render(<SummaryPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Hola, Ana' })).toBeInTheDocument();
    expect(screen.getByText('Objetivo: bajar grasa')).toBeInTheDocument();
    const next = screen.getByRole('heading', { name: 'Tu próxima consulta' }).closest('section')!;
    expect(within(next).getByText('Martes 29 de diciembre, 09:00')).toBeInTheDocument();
    expect(within(next).getByText('Seguimiento · Por confirmar')).toBeInTheDocument();
    const last = screen.getByRole('heading', { name: 'Tu última consulta' }).closest('section')!;
    expect(within(last).getByText('Martes 1 de diciembre, 09:00')).toBeInTheDocument();
  });

  it('says there are no appointments when she has none', async () => {
    stub(summary({ nextAppointment: null, lastAppointment: null }));
    render(<SummaryPage />);

    expect(await screen.findByText('Todavía no tienes una próxima consulta.')).toBeInTheDocument();
    expect(screen.getByText('Aún no hay una consulta anterior.')).toBeInTheDocument();
  });

  it('lists only the measures she has, with their change', async () => {
    stub(summary());
    render(<SummaryPage />);

    const card = (await screen.findByRole('heading', { name: 'Nutrición' })).closest('section')!;
    expect(within(card).getByText('1 de diciembre, y el cambio desde el 7 de septiembre')).toBeInTheDocument();
    const weight = within(card).getByText('Peso').closest('div')!;
    expect(weight).toHaveTextContent('68.4kg−5.8');
    expect(within(card).getByText('Músculo').closest('div')).toHaveTextContent('27.4%+1.6');
    // A single record has no change to show.
    expect(within(card).getByText('Cadera').closest('div')).toHaveTextContent('98cm');
    expect(within(card).getByText('Cadera').closest('div')).not.toHaveTextContent(/[+−]/);
    expect(within(card).queryByText('Cintura')).not.toBeInTheDocument();
  });

  it('shows the training of 30 days without minutes when there are none', async () => {
    stub(summary());
    render(<SummaryPage />);

    const card = (await screen.findByRole('heading', { name: 'Entrenamiento' })).closest('section')!;
    expect(within(card).getByText('Últimos 30 días')).toBeInTheDocument();
    expect(within(card).getByText('Entrenamientos').closest('div')).toHaveTextContent('12');
    expect(within(card).getByText('Ejercicios con progreso').closest('div')).toHaveTextContent('7 de 10');
    expect(within(card).getByText('Peso total movido').closest('div')).toHaveTextContent('28,450 kg');
    expect(within(card).queryByText('Minutos con tiempo')).not.toBeInTheDocument();
    // Something progressed: no note.
    expect(within(card).queryByText(/Sigue registrando|primeros registros/)).not.toBeInTheDocument();
  });

  it('shows the minutes of the timed exercises only when they are above 0', async () => {
    stub(summary({ training: { from: '', to: '', workouts: 3, exercisesProgressed: 1, exercisesCompared: 2, volumeKg: 0, timeMinutes: 45 } }));
    render(<SummaryPage />);

    const card = (await screen.findByRole('heading', { name: 'Entrenamiento' })).closest('section')!;
    expect(within(card).getByText('Minutos con tiempo').closest('div')).toHaveTextContent('45 min');
    expect(within(card).queryByText('Peso total movido')).not.toBeInTheDocument();
  });

  it('encourages her when exercises were compared and none progressed', async () => {
    stub(summary({ training: { from: '', to: '', workouts: 4, exercisesProgressed: 0, exercisesCompared: 5, volumeKg: 900, timeMinutes: 0 } }));
    render(<SummaryPage />);

    expect(await screen.findByText(/Esta vez ningún ejercicio subió/)).toBeInTheDocument();
  });

  it('points to the first logs when nothing could be compared yet', async () => {
    stub(summary({ training: { from: '', to: '', workouts: 1, exercisesProgressed: 0, exercisesCompared: 0, volumeKg: 300, timeMinutes: 0 } }));
    render(<SummaryPage />);

    expect(await screen.findByText('Con tus primeros registros verás aquí cómo avanzas.')).toBeInTheDocument();
    expect(screen.queryByText('Ejercicios con progreso')).not.toBeInTheDocument();
  });

  it('offers a retry when it cannot load', async () => {
    stub('fails');
    render(<SummaryPage />);

    expect(await screen.findByRole('button', { name: /intentar|reintentar/i })).toBeInTheDocument();
  });
});

describe('leaving the portal', () => {
  const press = async () => {
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Salir' }));
  };

  it('closes the session and goes to the PIN screen', async () => {
    stub(summary());
    render(<SummaryPage />);

    await press();

    await waitFor(() => expect(leaveTo).toHaveBeenCalledWith('/mi-libreta/entrar'));
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/portal/logout', expect.objectContaining({ method: 'POST' }));
  });

  it('says so when it cannot, and stays', async () => {
    vi.mocked(leaveTo).mockClear();
    fetchMock.mockImplementation(async (url) => (String(url).endsWith('/logout') ? failure(500, 'x') : success(summary())));
    render(<SummaryPage />);

    await press();

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cerrar tu sesión. Intenta de nuevo.');
    expect(leaveTo).not.toHaveBeenCalled();
  });
});
