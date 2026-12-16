import type { PortalWeekDto, ResolvedDay, WorkoutLogDto } from '@app/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { failure, success } from '@/test/apiResponses';
import { HistoryPage } from './HistoryPage';
import { WeekPage } from './WeekPage';

const fetchMock = vi.fn<typeof fetch>();

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const session = (title: string) => ({ title, exercises: [] });
// The plan starts on Monday 2026-12-07; week 2 starts on the 14th.
const weekFrom = (weekNumber: number, startDate: string, titles: Record<string, string> = {}): PortalWeekDto => {
  const first = Date.parse(`${startDate}T00:00:00Z`);
  const days: ResolvedDay[] = WEEKDAYS.map((weekday, index) => {
    const date = new Date(first + index * 86_400_000).toISOString().slice(0, 10);
    return { date, weekday, session: titles[date] ? session(titles[date]) : null, isOverride: false };
  });
  return { today: '2026-12-08', weekCount: 3, week: { weekNumber, startDate, endDate: days[6]!.date, days } };
};
const weeks: Record<string, PortalWeekDto> = {
  '1': weekFrom(1, '2026-12-07', { '2026-12-07': 'Empuje', '2026-12-08': 'Pierna' }),
  '2': weekFrom(2, '2026-12-14', { '2026-12-14': 'Tirón' }),
  '3': weekFrom(3, '2026-12-21'),
};

const emptySummary = { setCount: 0, volumeKg: 0, timeMinutes: 0, previousVolumeKg: null, volumeDiffKg: null, progressedCount: 0, durationMinutes: null, exercises: [] };
// Times are UTC; the practice is six hours behind.
const log = (id: string, date: string, title: string, extra: Partial<WorkoutLogDto> = {}): WorkoutLogDto => ({
  videos: [],
  id,
  date,
  sessionDay: date,
  version: 1,
  updatedAt: `${date}T20:00:00.000Z`,
  startedAt: `${date}T23:05:00.000Z`,
  finishedAt: `${date}T23:57:00.000Z`,
  sessionTitle: title,
  exercises: [
    {
      id: `${id}-e`.padEnd(16, '0'),
      exerciseId: 'a'.repeat(24),
      nameSnapshot: 'Press de banca',
      measure: 'reps_weight',
      sets: [{ id: `${id}-s`.padEnd(16, '0'), type: 'working', extra: false, done: true, reps: 10, weightKg: 30, note: 'Me dolió el hombro', coachComment: 'Baja un poco el peso' }],
    },
  ],
  summary: { ...emptySummary, durationMinutes: 52, exercises: [{ entryId: `${id}-e`.padEnd(16, '0'), result: 'progressed', sets: [] }] },
  ...extra,
});

// The server answers newest first.
const twoTheSameDay = [log('late', '2026-12-08', 'Pierna tarde', { startedAt: '2026-12-09T01:00:00.000Z', finishedAt: '2026-12-09T01:30:00.000Z' }), log('early', '2026-12-08', 'Pierna mañana'), log('old', '2026-12-05', 'Tirón')];

type Setup = { logs?: WorkoutLogDto[]; plan?: 'none' | 'fails' };
const get = (urlPart: string) => fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes(urlPart));

const stub = ({ logs = [], plan }: Setup) =>
  fetchMock.mockImplementation(async (url) => {
    const path = String(url);
    if (path.includes('/portal/week')) {
      if (plan === 'none') return failure(404, 'Todavía no tienes una rutina activa.');
      if (plan === 'fails') return failure(500, 'x');
      return success(weeks[new URL(path, 'http://x').searchParams.get('week') ?? '1']);
    }
    if (path.includes('/portal/workout-logs?')) return success(logs);
    return failure(500, 'x');
  });

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  // Tuesday 8 December 2026, noon in Mexico City.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-08T18:00:00.000Z') });
});
afterEach(() => {
  fetchMock.mockReset();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Semana', () => {
  it('shows the week of the plan with the planned sessions, rest days and Hoy', async () => {
    stub({});
    render(<WeekPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Tu semana' })).toBeInTheDocument();
    expect(screen.getByText('Semana 1 de 3')).toBeInTheDocument();
    expect(screen.getByText('Del 7 de diciembre al 13 de diciembre de 2026')).toBeInTheDocument();
    const today = screen.getByText('Martes 8 de diciembre').closest('li')!;
    expect(within(today).getByText('Hoy')).toBeInTheDocument();
    expect(within(today).getByText('Pierna')).toBeInTheDocument();
    expect(within(screen.getByText('Miércoles 9 de diciembre').closest('li')!).getByText('Descanso')).toBeInTheDocument();
  });

  it('lists every session of a day in the order they were started, also on a rest day', async () => {
    stub({ logs: [...twoTheSameDay, log('rest', '2026-12-09', 'Empuje')] });
    render(<WeekPage />);

    const tuesday = (await screen.findByText('Martes 8 de diciembre')).closest('li')!;
    const lines = within(tuesday).getAllByText(/^Hecho · /).map((item) => item.textContent);
    expect(lines).toEqual(['Hecho · Pierna mañana', 'Hecho · Pierna tarde']);
    expect(within(screen.getByText('Miércoles 9 de diciembre').closest('li')!).getByText('Hecho · Empuje')).toBeInTheDocument();
    expect(within(screen.getByText('Lunes 7 de diciembre').closest('li')!).queryByText(/Hecho/)).not.toBeInTheDocument();
  });

  it('moves between the weeks of the plan and stops at both ends', async () => {
    stub({});
    const user = userEvent.setup();
    render(<WeekPage />);

    expect(await screen.findByText('Semana 1 de 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Semana anterior' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Esta semana' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Semana siguiente' }));
    expect(await screen.findByText('Semana 2 de 3')).toBeInTheDocument();
    expect(get('/portal/week?week=2')).toHaveLength(1);
    expect(screen.getByText('Lunes 14 de diciembre')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Semana siguiente' }));
    expect(await screen.findByText('Semana 3 de 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Semana siguiente' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Esta semana' }));
    expect(await screen.findByText('Semana 1 de 3')).toBeInTheDocument();
  });

  it('jumps to the week of the day she picks, with a dot on the days she trained', async () => {
    stub({ logs: twoTheSameDay });
    const user = userEvent.setup();
    render(<WeekPage />);

    await user.click(await screen.findByRole('button', { name: 'Elegir día' }));
    expect(await screen.findByRole('button', { name: '8 de diciembre de 2026, con entrenamiento' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '16 de diciembre de 2026' }));

    expect(await screen.findByText('Semana 2 de 3')).toBeInTheDocument();
  });

  it('says there is no routine yet when she has no active plan', async () => {
    stub({ plan: 'none' });
    render(<WeekPage />);
    expect(await screen.findByText('Aún no tienes rutina')).toBeInTheDocument();
  });

  it('lets her try again when it does not load', async () => {
    stub({ plan: 'fails' });
    render(<WeekPage />);
    expect(await screen.findByRole('button', { name: 'Intentar de nuevo' })).toBeInTheDocument();
  });
});

describe('Historial', () => {
  it('shows each session of a day as its own card under the day, in the order they were started', async () => {
    stub({ logs: twoTheSameDay });
    render(<HistoryPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Historial' })).toBeInTheDocument();
    expect(screen.getByText('Del 9 de noviembre al 8 de diciembre de 2026')).toBeInTheDocument();
    const day = screen.getByRole('region', { name: 'Martes 8 de diciembre' });
    const titles = within(day).getAllByText(/^Pierna /).map((item) => item.textContent);
    expect(titles).toEqual(['Pierna mañana', 'Pierna tarde']);
    expect(screen.getByRole('region', { name: 'Sábado 5 de diciembre' })).toBeInTheDocument();
  });

  it('tells the times, how each exercise went and what her nutritionist said', async () => {
    stub({ logs: twoTheSameDay });
    render(<HistoryPage />);

    const day = await screen.findByRole('region', { name: 'Martes 8 de diciembre' });
    expect(within(day).getByText('17:05 a 17:57 · 52 min')).toBeInTheDocument();
    expect(within(day).getAllByText('Press de banca')).toHaveLength(2);
    expect(within(day).getAllByText('Progresaste').length).toBeGreaterThan(0);
    expect(within(day).getAllByText('10 × 30 kg').length).toBeGreaterThan(0);
    expect(within(day).getAllByText(/Baja un poco el peso/).length).toBeGreaterThan(0);
    expect(within(day).getAllByText(/Me dolió el hombro/).length).toBeGreaterThan(0);
  });

  it('filters by the day she picks and goes back to all of them', async () => {
    stub({ logs: twoTheSameDay });
    const user = userEvent.setup();
    render(<HistoryPage />);

    await user.click(await screen.findByRole('button', { name: 'Elegir día' }));
    await user.click(await screen.findByRole('button', { name: '5 de diciembre de 2026, con entrenamiento' }));

    expect(screen.getByRole('region', { name: 'Sábado 5 de diciembre' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Martes 8 de diciembre' })).not.toBeInTheDocument();
    expect(screen.getByText('5 de diciembre de 2026')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ver todos' }));
    expect(screen.getByRole('region', { name: 'Martes 8 de diciembre' })).toBeInTheDocument();
  });

  it('does not offer days after today', async () => {
    stub({ logs: twoTheSameDay });
    const user = userEvent.setup();
    render(<HistoryPage />);

    await user.click(await screen.findByRole('button', { name: 'Elegir día' }));
    expect(await screen.findByRole('button', { name: '9 de diciembre de 2026' })).toBeDisabled();
  });

  it('says so when she has not trained yet, and when she picks a day without training', async () => {
    stub({ logs: [] });
    render(<HistoryPage />);
    expect(await screen.findByText('Aún no tienes entrenamientos registrados.')).toBeInTheDocument();
  });

  it('says there is no training that day', async () => {
    stub({ logs: twoTheSameDay });
    const user = userEvent.setup();
    render(<HistoryPage />);

    await user.click(await screen.findByRole('button', { name: 'Elegir día' }));
    await user.click(await screen.findByRole('button', { name: '7 de diciembre de 2026' }));
    expect(screen.getByText('No hay entrenamiento registrado ese día.')).toBeInTheDocument();
  });
});

describe('Historial with videos', () => {
  const readyVideo = { id: 'vid-ready', entryId: `ready-e`.padEnd(16, '0'), status: 'ready' as const, readyAt: '2026-12-08T17:30:00.000Z', expiresAt: '2099-01-01T00:00:00.000Z' };
  const goneVideo = { id: 'vid-gone', entryId: `gone-e`.padEnd(16, '0'), status: 'expired' as const, readyAt: '2026-12-01T17:30:00.000Z', expiresAt: '2026-12-15T17:30:00.000Z' };
  const withExercise = (id: string, videos: WorkoutLogDto['videos']) => {
    const base = log(id, '2026-12-08', 'Pierna');
    return { ...base, exercises: [{ ...base.exercises[0]!, id: `${id}-e`.padEnd(16, '0') }], videos };
  };

  const stubWithUrl = (logs: WorkoutLogDto[]) =>
    fetchMock.mockImplementation(async (url) => {
      const path = String(url);
      if (path.includes('/portal/week')) return success(weeks['1']);
      if (path.includes('/portal/workout-logs?')) return success(logs);
      if (path.endsWith('/url')) return success({ url: 'https://bucket.example/v', expiresAt: '2026-12-15T10:10:00.000Z' });
      return failure(500, 'x');
    });

  it('lets her watch a video that is still there, read only', async () => {
    const logs = [withExercise('ready', [{ ...readyVideo, entryId: `ready-e`.padEnd(16, '0') }])];
    stubWithUrl(logs);
    render(<HistoryPage />);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Ver video' }));

    expect(await screen.findByLabelText('Reproductor del video')).toHaveAttribute('src', 'https://bucket.example/v');
    expect(get('/portal/workout-videos/vid-ready/url')).toHaveLength(1);
    // Recording, replacing and deleting belong to Hoy.
    expect(screen.queryByRole('button', { name: /Grabar|Reemplazar|Borrar/ })).not.toBeInTheDocument();
  });

  it('says the video is no longer available once it expired, and does not ask for a link', async () => {
    stubWithUrl([withExercise('gone', [{ ...goneVideo, entryId: `gone-e`.padEnd(16, '0') }])]);
    render(<HistoryPage />);

    expect(await screen.findByText('El video ya no está disponible.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver video' })).not.toBeInTheDocument();
    expect(get('/url')).toHaveLength(0);
  });

  it('shows nothing about videos on a session that has none', async () => {
    stub({ logs: [log('plain', '2026-12-08', 'Pierna')] });
    render(<HistoryPage />);

    await screen.findByText('Pierna');
    expect(screen.queryByText(/video/i)).not.toBeInTheDocument();
  });
});
