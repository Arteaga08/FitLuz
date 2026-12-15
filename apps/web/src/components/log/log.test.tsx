import type { OwnerRoutineDto, OwnerWorkoutLogDto, RoutineExercise } from '@app/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { failure, success } from '@/test/apiResponses';
import { OwnerLog } from './OwnerLog';

const fetchMock = vi.fn<typeof fetch>();

const TODAY = '2026-12-08'; // Tuesday
const EX_A = 'a'.repeat(24);
const EX_B = 'b'.repeat(24);
const EX_C = 'c'.repeat(24);

const exercise = (exerciseId: string, name: string): RoutineExercise => ({
  exerciseId,
  nameSnapshot: name,
  categoryNameSnapshot: 'Pierna',
  equipmentNameSnapshot: 'Barra',
  measure: 'reps_weight',
  rest: 60,
  notes: '',
  series: [
    { type: 'working', reps: '10', load: '45', durationSeconds: null },
    { type: 'working', reps: '10', load: '45', durationSeconds: null },
  ],
});
const routine = (id: string, name: string, weekdays: OwnerRoutineDto['weekdays'], exercises = [exercise(EX_A, 'Sentadilla con barra'), exercise(EX_B, 'Peso muerto rumano')]): OwnerRoutineDto => ({
  id: id.padEnd(24, '0'),
  name,
  weekdays,
  exercises,
  updatedAt: '2026-12-01T10:00:00.000Z',
});
const legs = routine('l', 'Pierna', ['tue', 'fri']);
const arm = routine('m', 'Brazo', ['tue']);
const chest = routine('c', 'Pecho', ['thu']);

type SaveBody = { version: number; exercises: { id?: string; exerciseId: string; sets: { id?: string; type?: string; done: boolean; reps?: number; weightKg?: number; rir?: number }[] }[] };
const emptySummary = { setCount: 0, volumeKg: 0, timeMinutes: 0, previousVolumeKg: null, volumeDiffKg: null, progressedCount: 0, durationMinutes: null, exercises: [] };

// The server numbers entries and sets and marks what is extra; this stands in for it.
const saved = (routineId: string, body: SaveBody, title = 'Pierna'): OwnerWorkoutLogDto => ({
  id: 'log-1'.padEnd(24, '0'),
  routineId,
  date: TODAY,
  version: body.version + 1,
  updatedAt: '2026-12-08T17:00:00.000Z',
  startedAt: '2026-12-08T17:02:00.000Z',
  finishedAt: '2026-12-08T17:50:00.000Z',
  sessionTitle: title,
  summary: { ...emptySummary, setCount: 2, durationMinutes: 48 },
  exercises: body.exercises.map((item, index) => ({
    id: `e${index}`.padEnd(16, '0'),
    exerciseId: item.exerciseId,
    nameSnapshot: item.exerciseId === EX_A ? 'Sentadilla con barra' : item.exerciseId === EX_B ? 'Peso muerto rumano' : 'Hip thrust',
    measure: 'reps_weight' as const,
    extra: item.exerciseId === EX_C,
    sets: item.sets.map((set, position) => ({
      id: `s${index}${position}`.padEnd(16, '0'),
      type: (set.type ?? 'working') as 'working',
      extra: false,
      done: set.done,
      ...(set.reps === undefined ? {} : { reps: set.reps }),
      ...(set.weightKg === undefined ? {} : { weightKg: set.weightKg }),
      ...(set.rir === undefined ? {} : { rir: set.rir }),
    })),
  })),
});

const logOf = (id: string, date: string, title: string, startedAt: string): OwnerWorkoutLogDto => ({
  ...saved(legs.id, { version: 0, exercises: [{ exerciseId: EX_A, sets: [{ done: true, reps: 10, weightKg: 45 }] }] }, title),
  id: id.padEnd(24, '0'),
  date,
  startedAt,
  finishedAt: startedAt,
});

type Setup = { routines?: OwnerRoutineDto[]; logs?: OwnerWorkoutLogDto[]; routineLog?: OwnerWorkoutLogDto | null };
type Call = { method: string; url: string; body: unknown };
const calls = (): Call[] => fetchMock.mock.calls.map(([url, init]) => ({ method: init?.method ?? 'GET', url: String(url), body: init?.body ? JSON.parse(String(init.body)) : undefined }));
const sent = (method: string, part: string) => calls().filter((call) => call.method === method && call.url.includes(part));

const setup = ({ routines = [legs, arm, chest], logs = [], routineLog = null }: Setup = {}) => {
  let stored = routines;
  fetchMock.mockImplementation(async (url, init) => {
    const path = String(url);
    const method = init?.method ?? 'GET';
    const body = (init?.body ? JSON.parse(String(init.body)) : {}) as never;
    if (path.endsWith('/me/routines') && method === 'GET') return success({ today: TODAY, routines: stored });
    if (path.endsWith('/me/routines') && method === 'POST') {
      const created = routine('n', (body as { name: string }).name, (body as { weekdays: never }).weekdays);
      stored = [...stored, created];
      return success(created);
    }
    if (/\/me\/routines\/[^/]+$/.test(path) && method === 'PATCH') {
      stored = stored.map((item) => (path.endsWith(item.id) ? { ...item, name: (body as { name: string }).name, updatedAt: '2026-12-08T10:00:00.000Z' } : item));
      return success(stored.find((item) => path.endsWith(item.id)));
    }
    if (/\/me\/routines\/[^/]+$/.test(path) && method === 'DELETE') {
      stored = stored.filter((item) => !path.endsWith(item.id));
      return success();
    }
    if (path.includes('/workout-logs/') && method === 'GET') return success({ log: routineLog });
    if (path.includes('/workout-logs/') && method === 'PUT') {
      const id = path.match(/routines\/([^/]+)\//)?.[1] ?? '';
      return success(saved(id, body as SaveBody, stored.find((item) => item.id === id)?.name));
    }
    if (path.includes('/me/workout-logs?')) return success(logs);
    // The library: nothing archived to count, one exercise to pick.
    if (path.includes('/exercises?includeArchived=true')) return success([]);
    if (path.includes('/exercises?')) return success([{ id: EX_C, name: 'Hip thrust', measure: 'reps_weight', equipmentName: 'Barra', imageUrl: null, categoryName: 'Pierna', categoryId: 'k'.repeat(24), equipmentId: 'q'.repeat(24), active: true }]);
    return failure(500, 'x');
  });
  render(<OwnerLog />);
  return userEvent.setup();
};

beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe('Rutinas', () => {
  it('marks "Toca hoy" on the routines whose weekdays include today, and says the days and exercises of each', async () => {
    setup();
    const card = (await screen.findByRole('heading', { name: 'Pierna' })).closest('li')!;
    expect(within(card).getByText('Toca hoy')).toBeInTheDocument();
    expect(within(card).getByText('Martes y viernes')).toBeInTheDocument();
    expect(within(card).getByText('Sentadilla con barra · Peso muerto rumano')).toBeInTheDocument();
    expect(within(screen.getByRole('heading', { name: 'Brazo' }).closest('li')!).getByText('Toca hoy')).toBeInTheDocument();
    expect(within(screen.getByRole('heading', { name: 'Pecho' }).closest('li')!).queryByText('Toca hoy')).not.toBeInTheDocument();
  });

  it('invites her to create the first one when she has none', async () => {
    setup({ routines: [] });
    expect(await screen.findByText(/Todavía no tienes rutinas/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear mi primera rutina' })).toBeInTheDocument();
  });

  it('does not let her pass 30 routines and says why', async () => {
    setup({ routines: Array.from({ length: 30 }, (_, index) => routine(`r${index}`, `Rutina ${index}`, [])) });
    expect(await screen.findByRole('button', { name: 'Agregar rutina' })).toBeDisabled();
    expect(screen.getByText('Llegaste al máximo de 30 rutinas. Borra una para agregar otra.')).toBeInTheDocument();
  });

  it('asks for a name and an exercise before sending, in plain words', async () => {
    const user = setup({ routines: [legs] });
    await user.click(await screen.findByRole('button', { name: 'Agregar rutina' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva rutina' });
    await user.click(within(dialog).getByRole('button', { name: 'Guardar rutina' }));
    expect(within(dialog).getByText('Ponle un nombre a la rutina.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Nombre'), 'Espalda');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar rutina' }));
    expect(within(dialog).getByText('Agrega al menos un ejercicio.')).toBeInTheDocument();
    expect(sent('POST', '/me/routines')).toHaveLength(0);
  });

  it('creates a routine with its days and exercises, and shows it in the list', async () => {
    const user = setup({ routines: [legs] });
    await user.click(await screen.findByRole('button', { name: 'Agregar rutina' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva rutina' });
    await user.type(within(dialog).getByLabelText('Nombre'), 'Glúteo');
    await user.click(within(dialog).getByRole('button', { name: 'Miércoles' }));
    await user.click(within(dialog).getByRole('button', { name: 'Agregar ejercicio' }));
    await user.click(await screen.findByRole('button', { name: 'Agregar Hip thrust' }));
    await user.click(within(dialog).getByRole('button', { name: 'Guardar rutina' }));

    expect(await screen.findByRole('heading', { name: 'Glúteo' })).toBeInTheDocument();
    const [post] = sent('POST', '/me/routines');
    expect(post?.body).toMatchObject({ name: 'Glúteo', weekdays: ['wed'], exercises: [{ exerciseId: EX_C, rest: null }] });
  });

  it('edits a routine and deletes it after asking', async () => {
    const user = setup({ routines: [legs, arm] });
    await user.click(await screen.findByRole('button', { name: 'Editar Brazo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Editar rutina' });
    const name = within(dialog).getByLabelText('Nombre');
    expect(name).toHaveValue('Brazo');
    await user.clear(name);
    await user.type(name, 'Brazo y hombro');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar rutina' }));
    expect(await screen.findByRole('heading', { name: 'Brazo y hombro' })).toBeInTheDocument();
    expect(sent('PATCH', arm.id)).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Editar Pierna' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Editar rutina' })).getByRole('button', { name: 'Eliminar rutina' }));
    await user.click(within(await screen.findByRole('dialog', { name: '¿Eliminar esta rutina?' })).getByRole('button', { name: 'Eliminar rutina' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Pierna' })).not.toBeInTheDocument());
    expect(sent('DELETE', legs.id)).toHaveLength(1);
  });
});

describe('Sesión de la dueña', () => {
  const start = async (user: ReturnType<typeof userEvent.setup>, name = 'Comenzar Pierna') => {
    await user.click(await screen.findByRole('button', { name }));
    await screen.findByRole('heading', { level: 2, name: 'Pierna' });
    await user.click(await screen.findByRole('button', { name: 'Iniciar entrenamiento' }));
    return screen.findByRole('dialog', { name: 'Pierna' });
  };

  it('opens the routine for today with its own title, a way to edit it and a way back', async () => {
    const user = setup();
    await user.click(await screen.findByRole('button', { name: 'Comenzar Pierna' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Pierna' })).toBeInTheDocument();
    expect(screen.getByText('Martes 8 de diciembre')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument();
    expect(sent('GET', `/me/routines/${legs.id}/workout-logs/${TODAY}`)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Mis rutinas' }));
    expect(await screen.findByRole('heading', { name: 'Brazo' })).toBeInTheDocument();
  });

  it('saves each tick under her routine and day, with the type of every set', async () => {
    const user = setup();
    const dialog = await start(user);
    await user.type(within(dialog).getAllByLabelText('RER, serie 1')[0]!, '2');
    await user.click(within(dialog).getAllByRole('button', { name: 'Guardar serie 1' })[0]!);

    // Leaving the RER saves it, and the ✓ saves again.
    await waitFor(() => expect(sent('PUT', `/me/routines/${legs.id}/workout-logs/${TODAY}`)).toHaveLength(2));
    const body = sent('PUT', '/workout-logs/')[1]?.body as SaveBody;
    expect(body.version).toBe(1);
    expect(body.exercises.map((item) => item.exerciseId)).toEqual([EX_A, EX_B]);
    expect(body.exercises[0]?.sets.map((set) => set.type)).toEqual(['working', 'working']);
    expect(body.exercises[0]?.sets[0]).toMatchObject({ done: true, reps: 10, weightKg: 45, rir: 2 });
  });

  it('adds a set of the type she picks, at the end, and sends it', async () => {
    const user = setup();
    const dialog = await start(user);
    const card = within(dialog).getByRole('region', { name: 'Sentadilla con barra' });
    await user.click(within(card).getByRole('button', { name: 'Agregar serie' }));
    await user.click(within(card).getByRole('button', { name: 'Drop' }));
    expect(within(card).getByText('Drop')).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Guardar serie 3' }));

    await waitFor(() => expect(sent('PUT', '/workout-logs/')).toHaveLength(1));
    const body = sent('PUT', '/workout-logs/')[0]?.body as SaveBody;
    expect(body.exercises[0]?.sets.map((set) => set.type)).toEqual(['working', 'working', 'drop']);
  });

  it('adds an exercise for this training only, and takes it away while nothing is ticked in it', async () => {
    const user = setup();
    const dialog = await start(user);
    await user.click(within(dialog).getByRole('button', { name: 'Agregar ejercicio' }));
    await user.click(await screen.findByRole('button', { name: 'Agregar Hip thrust' }));

    const card = await within(dialog).findByRole('region', { name: 'Hip thrust' });
    expect(within(card).getByText('Extra de hoy')).toBeInTheDocument();
    await waitFor(() => expect(sent('PUT', '/workout-logs/')).toHaveLength(1));
    expect((sent('PUT', '/workout-logs/')[0]?.body as SaveBody).exercises.map((item) => item.exerciseId)).toEqual([EX_A, EX_B, EX_C]);
    // The routine itself was not touched.
    expect(sent('PATCH', '/me/routines')).toHaveLength(0);

    await user.click(within(card).getByRole('button', { name: 'Quitar Hip thrust de hoy' }));
    expect(within(dialog).queryByRole('region', { name: 'Hip thrust' })).not.toBeInTheDocument();
    await waitFor(() => expect(sent('PUT', '/workout-logs/')).toHaveLength(2));
    expect((sent('PUT', '/workout-logs/')[1]?.body as SaveBody).exercises.map((item) => item.exerciseId)).toEqual([EX_A, EX_B]);
  });

  it('has no video for WhatsApp and no comment of a nutritionist', async () => {
    const user = setup({ routines: [{ ...legs, exercises: [{ ...exercise(EX_A, 'Sentadilla con barra'), series: [{ type: 'working', reps: '10', load: '45', durationSeconds: null }] }] }] });
    const dialog = await start(user);
    await user.type(within(dialog).getByLabelText('RER, serie 1'), '2');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar serie 1' }));
    const done = await screen.findByRole('dialog', { name: '¡Set terminado!' });
    expect(within(done).queryByText('Mandar video por WhatsApp')).not.toBeInTheDocument();
    expect(within(done).getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
  });

  it('shows the save error next to the session and lets her try again', async () => {
    const user = setup();
    const dialog = await start(user);
    fetchMock.mockImplementationOnce(async () => failure(409, 'x'));
    await user.click(within(dialog).getAllByRole('button', { name: 'Guardar serie 1' })[0]!);
    expect(await within(dialog).findByText('Tu libreta cambió en otro lugar. Recárgala para ver lo último.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Recargar' })).toBeInTheDocument();
  });
});

describe('Semana y Historial de la dueña', () => {
  const sessions = [
    logOf('late', '2026-12-08', 'Brazo', '2026-12-08T23:00:00.000Z'),
    logOf('early', '2026-12-08', 'Pierna', '2026-12-08T17:00:00.000Z'),
    logOf('old', '2026-12-05', 'Pecho', '2026-12-05T17:00:00.000Z'),
  ];

  it('shows her week with the routines of each day and every session she did, in the order she started', async () => {
    const user = setup({ logs: sessions });
    await user.click(await screen.findByRole('button', { name: 'Semana' }));
    expect(await screen.findByText('Del 7 de diciembre al 13 de diciembre de 2026')).toBeInTheDocument();
    const tuesday = screen.getByText('Martes 8 de diciembre').closest('li')!;
    expect(within(tuesday).getByText('Hoy')).toBeInTheDocument();
    expect(within(tuesday).getByText('Pierna · Brazo')).toBeInTheDocument();
    expect(within(tuesday).getAllByText(/^Hecho · /).map((item) => item.textContent)).toEqual(['Hecho · Pierna', 'Hecho · Brazo']);
    expect(within(screen.getByText('Miércoles 9 de diciembre').closest('li')!).getByText('Sin rutina')).toBeInTheDocument();
    expect(within(screen.getByText('Jueves 10 de diciembre').closest('li')!).getByText('Pecho')).toBeInTheDocument();
    expect(sent('GET', '/me/workout-logs?from=2026-11-09&to=2026-12-08')).toHaveLength(1);
  });

  it('moves between weeks and comes back to this one', async () => {
    const user = setup({ logs: sessions });
    await user.click(await screen.findByRole('button', { name: 'Semana' }));
    await screen.findByText('Martes 8 de diciembre');
    await user.click(screen.getByRole('button', { name: 'Semana siguiente' }));
    expect(await screen.findByText('Del 14 de diciembre al 20 de diciembre de 2026')).toBeInTheDocument();
    expect(screen.getByText('Lunes 14 de diciembre')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Esta semana' }));
    expect(await screen.findByText('Martes 8 de diciembre')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Semana anterior' }));
    expect(await screen.findByText('Sábado 5 de diciembre')).toBeInTheDocument();
  });

  it('lists each session as its own card under its day in Historial', async () => {
    const user = setup({ logs: sessions });
    await user.click(await screen.findByRole('button', { name: 'Historial' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Historial' })).toBeInTheDocument();
    const day = screen.getByRole('region', { name: 'Martes 8 de diciembre' });
    expect(within(day).getAllByText(/^(Pierna|Brazo)$/).map((item) => item.textContent)).toEqual(['Pierna', 'Brazo']);
    expect(screen.getByRole('region', { name: 'Sábado 5 de diciembre' })).toBeInTheDocument();
  });

  it('says so when she has not trained yet', async () => {
    const user = setup({ logs: [] });
    await user.click(await screen.findByRole('button', { name: 'Historial' }));
    expect(await screen.findByText('Aún no tienes entrenamientos registrados.')).toBeInTheDocument();
  });
});
