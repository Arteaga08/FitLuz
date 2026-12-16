import type { PortalWeekDto, ResolvedDay, WorkoutLogDto } from '@app/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { failure, success } from '@/test/apiResponses';
import { TodayPage } from './TodayPage';

const fetchMock = vi.fn<typeof fetch>();

const EX_A = 'a'.repeat(24);
const EX_B = 'b'.repeat(24);
const exercise = (exerciseId: string, name: string, reps: string, load: string) => ({
  exerciseId,
  nameSnapshot: name,
  categoryNameSnapshot: 'Pierna',
  equipmentNameSnapshot: 'Barra',
  measure: 'reps_weight' as const,
  rest: 60,
  notes: '',
  series: [
    { type: 'working' as const, reps, load, durationSeconds: null },
    { type: 'working' as const, reps, load, durationSeconds: null },
  ],
});
const legs = { title: 'Pierna', exercises: [exercise(EX_A, 'Sentadilla con barra', '10', '45'), exercise(EX_B, 'Peso muerto rumano', '12', '30')] };
const push = { title: 'Empuje', exercises: [exercise(EX_A, 'Press de banca', '10', '30')] };

const days = (today: ResolvedDay['session'], thursday: ResolvedDay['session']): ResolvedDay[] =>
  ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'].map((date, index) => ({
    date,
    weekday: (['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const)[index]!,
    session: date === '2026-12-08' ? today : date === '2026-12-10' ? thursday : null,
    isOverride: false,
  }));
const week = (today: ResolvedDay['session'], thursday: ResolvedDay['session'] = null): PortalWeekDto => ({
  today: '2026-12-08',
  weekCount: 4,
  week: { weekNumber: 1, startDate: '2026-12-07', endDate: '2026-12-13', days: days(today, thursday) },
});

const emptySummary = { setCount: 0, volumeKg: 0, timeMinutes: 0, previousVolumeKg: null, volumeDiffKg: null, progressedCount: 0, durationMinutes: null, exercises: [] };

// The server numbers sets and entries; this stands in for it.
type SaveBody = { version: number; exercises: { exerciseId: string; sets: { done: boolean; reps?: number; weightKg?: number; durationSeconds?: number }[] }[] };
const saved = (body: SaveBody, sessionDay = '2026-12-08'): WorkoutLogDto => ({
  videos: [],
  id: `log-${sessionDay}`,
  date: '2026-12-08',
  sessionDay,
  version: body.version + 1,
  updatedAt: '2026-12-08T17:00:00.000Z',
  startedAt: '2026-12-08T17:02:00.000Z',
  finishedAt: '2026-12-08T17:50:00.000Z',
  sessionTitle: 'Pierna',
  summary: {
    ...emptySummary,
    setCount: 2,
    volumeKg: 900,
    progressedCount: 1,
    durationMinutes: 48,
    exercises: body.exercises.map((item, index) => ({
      entryId: `e${index}`.padEnd(16, '0'),
      result: 'progressed' as const,
      sets: item.sets.map((_, position) => ({ setId: `s${index}${position}`.padEnd(16, '0'), change: 'up' as const, previous: { reps: 10, weightKg: 40 } })),
    })),
  },
  exercises: body.exercises.map((item, index) => ({
    id: `e${index}`.padEnd(16, '0'),
    exerciseId: item.exerciseId,
    nameSnapshot: index === 0 ? 'Sentadilla con barra' : 'Peso muerto rumano',
    measure: 'reps_weight' as const,
    sets: item.sets.map((set, position) => ({ id: `s${index}${position}`.padEnd(16, '0'), type: 'working' as const, extra: false, ...set })),
  })),
});

type Setup = { week?: PortalWeekDto | 'none'; log?: WorkoutLogDto | null; logs?: WorkoutLogDto[]; save?: (body: SaveBody, session: string) => Response };
const puts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT').map(([url, init]) => ({ url: String(url), body: JSON.parse(String(init?.body)) }));

const setup = ({ week: plan = week(legs), log = null, logs = log ? [log] : [], save }: Setup = {}) => {
  fetchMock.mockImplementation(async (url, init) => {
    const path = String(url);
    if (path.endsWith('/portal/week')) return plan === 'none' ? failure(404, 'Todavía no tienes una rutina activa.') : success(plan);
    if (init?.method === 'PUT') {
      const body = JSON.parse(String(init.body)) as SaveBody;
      const session = new URL(path, 'http://x').searchParams.get('session') ?? '';
      return save ? save(body, session) : success(saved(body, session));
    }
    if (path.includes('/portal/workout-logs?')) return success(logs);
    if (init?.method === 'DELETE' && path.includes('/portal/workout-videos/')) return success();
    return failure(500, 'x');
  });
  render(<TodayPage />);
  return userEvent.setup();
};

// The routine is first a card; the sets live in the training window.
const startTraining = async (user: ReturnType<typeof userEvent.setup>, name: RegExp | string = 'Iniciar entrenamiento') => {
  await user.click(await screen.findByRole('button', { name }));
  return screen.findByRole('dialog', { name: /Hoy ·/ });
};

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe('Hoy without a session', () => {
  it('says there is no routine yet when she has no active plan', async () => {
    setup({ week: 'none' });
    expect(await screen.findByText('Aún no tienes rutina')).toBeInTheDocument();
  });

  it('says today is a rest day and lets her pick another session of the week', async () => {
    const user = setup({ week: week(null, push) });
    expect(await screen.findByText('Hoy toca descanso')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Elegir sesión' }));
    await user.click(await screen.findByRole('button', { name: /Empuje/ }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Hoy · Empuje' })).toBeInTheDocument();
    expect(screen.getByText('Press de banca')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar entrenamiento' })).toBeInTheDocument();
  });

  it('does not offer to choose when the week has no routine at all', async () => {
    setup({ week: week(null) });
    await screen.findByText('Hoy toca descanso');
    expect(screen.queryByRole('button', { name: 'Elegir sesión' })).not.toBeInTheDocument();
  });
});

describe('Hoy with a session', () => {
  it('shows the routine of today as a card with the plan of each exercise, and a button to start', async () => {
    setup();
    expect(await screen.findByRole('heading', { level: 1, name: 'Hoy · Pierna' })).toBeInTheDocument();
    expect(screen.getByText('Martes 8 de diciembre')).toBeInTheDocument();
    expect(screen.getByText('2 × 10 · 45 kg · 60 s')).toBeInTheDocument();
    expect(screen.getByText('Peso muerto rumano')).toBeInTheDocument();
    // The sets only open with the button.
    expect(screen.queryByRole('region', { name: 'Peso muerto rumano' })).not.toBeInTheDocument();
  });

  it('opens the training in a window, and closing it does not finish the day', async () => {
    const user = setup();
    const dialog = await startTraining(user);
    expect(within(dialog).getByRole('region', { name: 'Peso muerto rumano' })).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: /Hoy ·/ })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Iniciar entrenamiento' })).toBeInTheDocument();
  });

  it('saves what she typed when she closes the window', async () => {
    const user = setup();
    const dialog = await startTraining(user);

    await user.clear(within(dialog).getAllByLabelText('Repeticiones, serie 1')[0]!);
    await user.type(within(dialog).getAllByLabelText('Repeticiones, serie 1')[0]!, '12');
    await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));

    await waitFor(() => expect(puts()).toHaveLength(1));
    expect(puts()[0]!.body.exercises[0].sets[0]).toEqual({ done: false, reps: 12, weightKg: 45 });
  });

  it('has a button that says which cells are missing, with the set and what it lacks', async () => {
    const user = setup();
    const dialog = await startTraining(user);
    await user.click(within(dialog).getByRole('button', { name: 'Revisar qué falta' }));
    const report = within(dialog).getByRole('status', { name: 'Revisar qué falta' });
    expect(within(report).getByText('Te faltan por registrar 4 series:')).toBeInTheDocument();
    expect(within(report).getAllByText(/serie 1: RER, marcar ✓/)).toHaveLength(2);

    for (const rir of within(dialog).getAllByLabelText('RER, serie 1')) await user.type(rir, '2');
    for (const check of within(dialog).getAllByRole('button', { name: 'Guardar serie 1' })) await user.click(check);
    expect(within(report).getByText('Te faltan por registrar 2 series:')).toBeInTheDocument();
  });

  it('can finish before everything is filled, once something is ticked', async () => {
    const user = setup();
    const dialog = await startTraining(user);
    const finish = within(dialog).getByRole('button', { name: 'Finalizar entrenamiento' });
    expect(finish).toBeDisabled();

    await user.click(within(dialog).getAllByRole('button', { name: 'Guardar serie 1' })[0]!);
    await waitFor(() => expect(puts()).toHaveLength(1));
    await waitFor(() => expect(finish).toBeEnabled());
    await user.click(finish);
    expect(await screen.findByRole('dialog', { name: 'Entrenamiento terminado' })).toBeInTheDocument();
  });

  it('skips the rest of the timer', async () => {
    const user = setup();
    const dialog = await startTraining(user);
    await user.click(within(dialog).getAllByRole('button', { name: 'Guardar serie 1' })[0]!);
    expect(within(dialog).getByText('Descansando')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Omitir descanso' }));
    expect(within(dialog).queryByText('Descansando')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Omitir descanso' })).not.toBeInTheDocument();
  });

  it('types the weight in pounds and keeps it in kilos', async () => {
    const user = setup();
    const dialog = await startTraining(user);
    await user.click(within(dialog).getAllByRole('button', { name: /Peso en kilos/ })[0]!);
    const weight = within(dialog).getAllByLabelText('Peso en libras, serie 1')[0]!;
    expect(weight).toHaveValue('99.2');
    await user.clear(weight);
    await user.type(weight, '100');
    await user.tab();
    await waitFor(() => expect(puts()).toHaveLength(1));
    expect(puts()[0]!.body.exercises[0].sets[0]).toMatchObject({ weightKg: 45.36 });
  });

  it('finishes when everything is filled, shows the statistics and leaves the day as finished', async () => {
    const user = setup();
    const dialog = await startTraining(user);

    for (const name of ['serie 1', 'serie 2']) {
      for (const rir of within(dialog).getAllByLabelText(`RER, ${name}`)) await user.type(rir, '2');
      for (const check of within(dialog).getAllByRole('button', { name: `Guardar ${name}` })) await user.click(check);
    }
    await user.click(within(dialog).getByRole('button', { name: 'Finalizar entrenamiento' }));

    const stats = await screen.findByRole('dialog', { name: 'Entrenamiento terminado' });
    expect(within(stats).getByText('Duración')).toBeInTheDocument();
    expect(within(stats).getByText('48 min')).toBeInTheDocument();
    expect(within(stats).getByText('11:02')).toBeInTheDocument();
    expect(within(stats).getByText('11:50')).toBeInTheDocument();

    // The window has its own close (X); the last one is the button of the statistics.
    await user.click(within(stats).getAllByRole('button', { name: 'Cerrar' }).at(-1)!);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /Hoy ·/ })).not.toBeInTheDocument());

    // Back on Hoy the day is finished: no more "Continuar".
    expect(screen.getByText('Terminado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Continuar entrenamiento|Iniciar entrenamiento/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver estadísticas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Revisar series' })).toBeInTheDocument();
  });

  it('saves with the version when she ticks a set, and sends the suggestion she ticked', async () => {
    const user = setup();
    await startTraining(user);

    await user.click(screen.getAllByRole('button', { name: 'Guardar serie 1' })[0]!);

    await waitFor(() => expect(puts()).toHaveLength(1));
    // The session is told in the URL, not in the body.
    expect(puts()[0]!.url).toBe('/api/v1/portal/workout-logs/2026-12-08?session=2026-12-08');
    expect(puts()[0]!.body).toMatchObject({ version: 0 });
    expect(puts()[0]!.body).not.toHaveProperty('sessionDay');
    expect(puts()[0]!.body.exercises[0].sets[0]).toEqual({ done: true, reps: 10, weightKg: 45 });
    // Nothing else was touched: the rest of the plan is not sent as if it had been done.
    expect(puts()[0]!.body.exercises[0].sets[1]).toEqual({ done: false });
  });

  it('sends the next save with the version the server gave', async () => {
    const user = setup();
    await startTraining(user);
    const first = screen.getAllByRole('button', { name: 'Guardar serie 1' })[0]!;
    await user.click(first);
    await waitFor(() => expect(puts()).toHaveLength(1));
    await waitFor(() => expect(first).toHaveAttribute('aria-pressed', 'true'));

    await user.click(screen.getAllByRole('button', { name: 'Guardar serie 2' })[0]!);

    await waitFor(() => expect(puts()).toHaveLength(2));
    expect(puts()[1]!.body.version).toBe(1);
  });

  it('opens "Set terminado" with how it went when the last set of an exercise is ticked', async () => {
    const user = setup();
    await startTraining(user);

    await user.click(screen.getAllByRole('button', { name: 'Guardar serie 1' })[0]!);
    await waitFor(() => expect(puts()).toHaveLength(1));
    await user.click(screen.getAllByRole('button', { name: 'Guardar serie 2' })[0]!);

    const dialog = await screen.findByRole('dialog', { name: '¡Set terminado!' });
    expect(within(dialog).getByText('¡Felicidades, progresaste en este ejercicio!')).toBeInTheDocument();
    expect(within(dialog).getAllByText('Subió')).toHaveLength(2);
    // The video moved to the card of the exercise: this box is only about how it went.
    expect(within(dialog).queryByRole('link', { name: /WhatsApp/ })).not.toBeInTheDocument();
  });

  it('says it plainly when the save fails and tries again', async () => {
    let failing = true;
    const user = setup({ save: (body, session) => (failing ? failure(500, 'boom') : success(saved(body, session))) });
    await startTraining(user);

    await user.click(screen.getAllByRole('button', { name: 'Guardar serie 1' })[0]!);
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal');

    failing = false;
    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('asks her to reload when the log changed somewhere else', async () => {
    const user = setup({ save: () => failure(409, 'La libreta cambió mientras la editabas.') });
    await startTraining(user);

    await user.click(screen.getAllByRole('button', { name: 'Guardar serie 1' })[0]!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Tu libreta cambió en otro lugar');
    expect(screen.getByRole('button', { name: 'Recargar' })).toBeInTheDocument();
  });

  it('keeps what was logged today: ticks, values and the version', async () => {
    const user = setup({ log: saved({ version: 4, exercises: [{ exerciseId: EX_A, sets: [{ done: true, reps: 11, weightKg: 47.5 }, { done: false }] }, { exerciseId: EX_B, sets: [{ done: false }, { done: false }] }] }) });
    await startTraining(user, 'Continuar entrenamiento');
    expect(screen.getAllByLabelText('Peso en kilos, serie 1')[0]).toHaveValue('47.5');
    expect(screen.getAllByRole('button', { name: 'Guardar serie 1' })[0]).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('Hoy with several sessions in one day', () => {
  const legsLog = () => saved({ version: 4, exercises: [{ exerciseId: EX_A, sets: [{ done: true, reps: 11, weightKg: 47.5 }, { done: false }] }, { exerciseId: EX_B, sets: [{ done: false }, { done: false }] }] }, '2026-12-08');
  const pushLog = () => ({ ...saved({ version: 0, exercises: [{ exerciseId: EX_A, sets: [{ done: false }, { done: false }] }] }, '2026-12-10'), sessionTitle: 'Empuje' });

  it('offers to add another session while the week has one that is not on Hoy yet', async () => {
    const user = setup({ week: week(legs, push) });
    await screen.findByText('Sentadilla con barra');
    // One card opens by itself; back to Hoy to see the list.
    await user.click(screen.getByRole('button', { name: 'Volver a Hoy' }));
    expect(await screen.findByText(/0 de 4 series/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Agregar otra sesión' }));
    const choose = await screen.findByRole('dialog', { name: 'Elige tu sesión' });
    // Only the sessions that are not on Hoy yet.
    expect(within(choose).getByRole('button', { name: /Empuje/ })).toBeInTheDocument();
    expect(within(choose).queryByRole('button', { name: /Pierna/ })).not.toBeInTheDocument();
  });

  it('shows one card per session of today and keeps what each one has', async () => {
    const user = setup({ week: week(legs, push), logs: [pushLog(), legsLog()] });
    expect(await screen.findByRole('heading', { level: 1, name: 'Hoy' })).toBeInTheDocument();
    const cards = screen.getAllByRole('listitem');
    // In the order they were started: the server answers newest first.
    expect(cards[0]).toHaveTextContent('Pierna');
    expect(cards[0]).toHaveTextContent('1 de 4 series');
    expect(within(cards[0]!).getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
    expect(cards[1]).toHaveTextContent('Empuje');
    expect(within(cards[1]!).getByRole('button', { name: 'Empezar' })).toBeInTheDocument();
    // Both sessions are on Hoy: nothing left to add.
    expect(screen.queryByRole('button', { name: 'Agregar otra sesión' })).not.toBeInTheDocument();

    await user.click(within(cards[1]!).getByRole('button', { name: 'Empezar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Hoy · Empuje' })).toBeInTheDocument();
  });

  it('saves a session in its own URL with its own version, and nothing asks to replace what the other one has', async () => {
    const user = setup({ week: week(legs, push), logs: [pushLog(), legsLog()] });
    await screen.findByRole('heading', { level: 1, name: 'Hoy' });
    await user.click(within(screen.getAllByRole('listitem')[1]!).getByRole('button', { name: 'Empezar' }));
    await startTraining(user);

    await user.click(screen.getAllByRole('button', { name: 'Guardar serie 1' })[0]!);

    await waitFor(() => expect(puts()).toHaveLength(1));
    expect(puts()[0]!.url).toBe('/api/v1/portal/workout-logs/2026-12-08?session=2026-12-10');
    expect(puts()[0]!.body.version).toBe(1);
    expect(screen.queryByRole('dialog', { name: /Cambiar la sesión/ })).not.toBeInTheDocument();
  });

  it('adds a session over one that has ticks without asking, and the new one starts at version 0', async () => {
    const user = setup({ week: week(legs, push), log: legsLog() });
    await screen.findByRole('heading', { level: 1, name: 'Hoy · Pierna' });
    await user.click(screen.getByRole('button', { name: 'Volver a Hoy' }));
    await user.click(await screen.findByRole('button', { name: 'Agregar otra sesión' }));
    await user.click(await screen.findByRole('button', { name: /Empuje/ }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Hoy · Empuje' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: /Cambiar la sesión/ })).not.toBeInTheDocument();
    const dialog = await startTraining(user);
    await user.click(within(dialog).getAllByRole('button', { name: 'Guardar serie 1' })[0]!);
    await waitFor(() => expect(puts()).toHaveLength(1));
    expect(puts()[0]!.url).toContain('session=2026-12-10');
    expect(puts()[0]!.body.version).toBe(0);
  });

  it('keeps the date of today in the header and names the day of a session picked from another day', async () => {
    const user = setup({ week: week(null, push) });
    await screen.findByText('Hoy toca descanso');
    await user.click(screen.getByRole('button', { name: 'Elegir sesión' }));
    await user.click(await screen.findByRole('button', { name: /Empuje/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Hoy · Empuje' })).toBeInTheDocument();
    expect(screen.getByText('Martes 8 de diciembre')).toBeInTheDocument();
    expect(screen.getByText('Sesión del jueves 10 de diciembre')).toBeInTheDocument();
  });
});

describe('Hoy with a time exercise', () => {
  const plank = {
    ...exercise(EX_A, 'Plancha', '', ''),
    measure: 'time' as const,
    series: [{ type: 'working' as const, reps: '', load: '', durationSeconds: 45 }],
  };

  it('shows the target time, asks for time and RER only, and the tick takes the stopwatch as the time', async () => {
    const user = setup({ week: week({ title: 'Core', exercises: [plank] }) });
    expect(await screen.findByText('1 × 45 s · 60 s')).toBeInTheDocument();
    const dialog = await startTraining(user);

    expect(within(dialog).queryByLabelText(/Repeticiones/)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Peso en kilos/)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText('Tiempo, serie 1')).toHaveValue('45');

    await user.click(within(dialog).getByRole('button', { name: 'Cronómetro' }));
    await user.click(within(dialog).getByRole('button', { name: 'Sumar 15 segundos al cronómetro' }));
    expect(within(dialog).getByLabelText('Cronómetro')).toHaveTextContent('0:15');
    // It cannot be paused: only ±15 s.
    expect(within(dialog).queryByRole('button', { name: /pausa|detener/i })).not.toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('RER, serie 1'), '2');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar serie 1' }));
    // Leaving the RER field saves once; the tick saves again, with the time the stopwatch read.
    await waitFor(() => expect(puts().at(-1)?.body.exercises[0].sets[0].done).toBe(true));
    expect(puts().at(-1)!.body.exercises[0].sets[0]).toMatchObject({ done: true, durationSeconds: 15, rir: 2 });
    expect(puts().at(-1)!.body.exercises[0].sets[0]).not.toHaveProperty('reps');
    expect(within(dialog).getByLabelText('Tiempo, serie 1')).toHaveValue('15');
  });
});

describe('Hoy with videos', () => {
  const entry = 'e0'.padEnd(16, '0');
  const twoExercises: SaveBody = {
    version: 1,
    exercises: [
      { exerciseId: EX_A, sets: [{ done: false }, { done: false }] },
      { exerciseId: EX_B, sets: [{ done: false }, { done: false }] },
    ],
  };
  const withVideo = (): WorkoutLogDto => ({
    ...saved(twoExercises),
    videos: [{ id: 'vid1', entryId: entry, status: 'ready', readyAt: '2026-12-08T17:30:00.000Z', expiresAt: '2099-01-01T00:00:00.000Z' }],
  });
  const deletes = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE').map(([url]) => String(url));

  it('offers to record a video on each exercise, and WhatsApp is not there yet', async () => {
    const user = setup();
    const dialog = await startTraining(user);

    expect(within(dialog).getAllByRole('button', { name: 'Grabar video' })).toHaveLength(2);
    expect(within(dialog).queryByRole('link', { name: /WhatsApp/ })).not.toBeInTheDocument();
  });

  it('opens the recorder from the exercise', async () => {
    const user = setup();
    const dialog = await startTraining(user);

    await user.click(within(dialog).getAllByRole('button', { name: 'Grabar video' })[0]!);

    expect(await screen.findByRole('dialog', { name: 'Grabar video' })).toBeInTheDocument();
  });

  it('shows the video she already has with when it goes away, and offers to watch, replace or delete it', async () => {
    const user = setup({ log: withVideo() });
    const dialog = await startTraining(user);
    const card = within(dialog).getByRole('region', { name: 'Sentadilla con barra' });

    expect(within(card).getByText('Video guardado')).toBeInTheDocument();
    expect(within(card).getByText(/^Se borra el /)).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Ver' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Reemplazar' })).toBeInTheDocument();
    // The other exercise has none.
    expect(within(dialog).getAllByRole('button', { name: 'Grabar video' })).toHaveLength(1);
  });

  it('deletes the video after she confirms, and the exercise can record again', async () => {
    const user = setup({ log: withVideo() });
    const dialog = await startTraining(user);
    const card = within(dialog).getByRole('region', { name: 'Sentadilla con barra' });

    await user.click(within(card).getByRole('button', { name: 'Borrar' }));
    const confirm = await screen.findByRole('dialog', { name: '¿Borrar este video?' });
    expect(deletes()).toHaveLength(0);
    await user.click(within(confirm).getByRole('button', { name: 'Sí, borrar' }));

    await waitFor(() => expect(deletes()).toEqual(['/api/v1/portal/workout-videos/vid1']));
    await waitFor(() => expect(within(card).getByRole('button', { name: 'Grabar video' })).toBeInTheDocument());
    expect(within(card).queryByText('Video guardado')).not.toBeInTheDocument();
  });

  it('keeps the video and says so in plain words when the delete fails', async () => {
    const user = setup({ log: withVideo() });
    fetchMock.mockImplementation(async (url, init) => {
      const path = String(url);
      if (init?.method === 'DELETE') return failure(500, 'boom');
      if (path.endsWith('/portal/week')) return success(week(legs));
      if (path.includes('/portal/workout-logs?')) return success([withVideo()]);
      return failure(500, 'x');
    });
    const dialog = await startTraining(user);
    const card = within(dialog).getByRole('region', { name: 'Sentadilla con barra' });

    await user.click(within(card).getByRole('button', { name: 'Borrar' }));
    await user.click(within(await screen.findByRole('dialog', { name: '¿Borrar este video?' })).getByRole('button', { name: 'Sí, borrar' }));

    expect(await screen.findByText('No pudimos borrar el video. Intenta de nuevo.')).toBeInTheDocument();
    expect(within(card).getByText('Video guardado')).toBeInTheDocument();
  });
});
