import type { ExerciseDto, LibraryTermDto } from '@app/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { messages } from '@/lib/messages/es-MX';
import { failure, success } from '@/test/apiResponses';
import { LibraryView } from './LibraryView';

vi.mock('next/navigation', async () => {
  const { router, useSearchParams } = await import('@/test/navigation');
  return { usePathname: () => '/biblioteca', useRouter: () => router, useSearchParams };
});

const text = messages.library;

const squat: ExerciseDto = {
  id: 'e1',
  name: 'Sentadilla con barra',
  categoryId: 'c1',
  categoryName: 'Cuádriceps',
  equipmentId: 'q1',
  equipmentName: 'Barra',
  measure: 'reps_weight' as const,
  imageUrl: null,
  isCustom: true,
  active: true,
};
const term = (id: string, name: string, active = true): LibraryTermDto => ({ id, name, active, isCustom: false });
const categories = [term('c1', 'Cuádriceps'), term('c2', 'Femoral'), term('c3', 'Cuello', false), term('c4', 'Cardio')];
const equipment = [term('q1', 'Barra'), term('q2', 'Polea')];

type Call = { method: string; path: string; query: URLSearchParams; body: unknown };
type Handler = (call: Call) => Response | undefined;

const page = (items: unknown[], total = items.length) =>
  new Response(
    JSON.stringify({
      status: 'success',
      message: 'OK',
      data: items,
      meta: { total, page: 1, limit: 20, pages: Math.ceil(total / 20) },
    }),
  );

let calls: Call[] = [];

const serve = (override: Handler = () => undefined) => {
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit) => {
      const url = new URL(input, 'http://localhost');
      const call: Call = {
        method: init.method ?? 'GET',
        path: url.pathname.replace('/api/v1', ''),
        query: url.searchParams,
        body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : init.body,
      };
      calls.push(call);
      const custom = override(call);
      if (custom) return custom;
      const { method, path } = call;
      if (method === 'GET' && path === '/exercises') return page([squat]);
      if (method === 'GET' && path === '/exercise-categories') return success(categories);
      if (method === 'GET' && path === '/exercise-equipment') return success(equipment);
      if (path.startsWith('/exercise')) return success(squat);
      return failure(404, 'No encontramos eso.');
    }),
  );
};

const writes = () => calls.filter((call) => call.method !== 'GET').map(({ method, path, body }) => ({ method, path, body }));
const photo = (type = 'image/png') => new File(['x'], 'foto.png', { type });

const mount = async () => {
  render(
    <ToastProvider>
      <LibraryView />
    </ToastProvider>,
  );
  await waitFor(() => expect(screen.getByRole('button', { name: text.exercises.new })).toBeEnabled());
  return userEvent.setup();
};

const show = async () => {
  const user = await mount();
  // The categories come first: the exercises show up once one is picked.
  await user.click(await screen.findByRole('button', { name: /Cuádriceps/ }));
  await screen.findByRole('button', { name: /Sentadilla con barra/ });
  return user;
};

const openNew = async (listed = true) => {
  const user = listed ? await show() : await mount();
  await user.click(screen.getByRole('button', { name: text.exercises.new }));
  return { user, dialog: within(screen.getByRole('dialog', { name: text.exercise.newTitle })) };
};

beforeEach(() => {
  window.history.replaceState(null, '', '/biblioteca');
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
  serve();
});
afterEach(() => vi.unstubAllGlobals());

describe('library tabs', () => {
  it('keeps the tab in the address', async () => {
    const user = await show();

    expect(screen.getByRole('tab', { name: text.tabs.templates })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: text.tabs.foods }));

    expect(window.location.search).toBe('?vista=alimentos');
    expect(screen.getByRole('searchbox', { name: text.foods.search })).toBeInTheDocument();
  });
});

describe('exercise list', () => {
  it('searches and filters, offering only active terms', async () => {
    const user = await mount();

    await user.click(screen.getByRole('button', { name: `${text.exercises.category} ${text.exercises.allCategories}` }));
    expect(screen.queryByRole('option', { name: 'Cuello' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: 'Femoral' }));
    await user.type(screen.getByRole('searchbox', { name: text.exercises.search }), 'curl');
    await user.click(screen.getByRole('checkbox', { name: text.exercises.showArchived }));

    await waitFor(() => {
      const last = calls.filter((call) => call.path === '/exercises').at(-1);
      expect(Object.fromEntries(last!.query)).toMatchObject({ search: 'curl', categoryId: 'c2', includeArchived: 'true' });
    });
  });

  it('says the library is empty, or that nothing matches', async () => {
    serve((call) => (call.path === '/exercises' ? page([]) : undefined));
    render(
      <ToastProvider>
        <LibraryView />
      </ToastProvider>,
    );
    const user = userEvent.setup();

    expect(await screen.findByText(text.exercises.empty)).toBeInTheDocument();
    await user.type(screen.getByRole('searchbox'), 'zzz');

    expect(await screen.findByText(text.exercises.noMatch)).toBeInTheDocument();
  });

  it('adds the next page', async () => {
    serve((call) => {
      if (call.path !== '/exercises') return undefined;
      return call.query.get('page') === '2' ? page([{ ...squat, id: 'e2', name: 'Zancadas' }], 21) : page([squat], 21);
    });
    const user = await show();

    await user.click(screen.getByRole('button', { name: text.exercises.more }));

    expect(await screen.findByRole('button', { name: /Zancadas/ })).toBeInTheDocument();
  });

  it('shows the barbell when the photo does not load', async () => {
    serve((call) => (call.path === '/exercises' ? page([{ ...squat, imageUrl: 'https://stub.invalid/x' }]) : undefined));
    await show();
    const row = screen.getByRole('button', { name: /Sentadilla/ });

    row.querySelector('img')!.dispatchEvent(new Event('error'));

    await waitFor(() => expect(row.querySelector('img')).toBeNull());
  });
});

describe('exercise dialog', () => {
  it('asks for the name before sending anything', async () => {
    const { user, dialog } = await openNew();

    await user.click(dialog.getByRole('button', { name: text.exercise.save }));

    expect(dialog.getByText(text.exercise.missingName)).toBeInTheDocument();
    expect(writes()).toEqual([]);
  });

  it('offers to add the first category and equipment when there are none, and picks them', async () => {
    const added: Record<string, LibraryTermDto[]> = { '/exercise-categories': [], '/exercise-equipment': [] };
    serve((call) => {
      const list = added[call.path];
      if (!list) return undefined;
      if (call.method === 'POST') list.push(term(`new${call.path}`, (call.body as { name: string }).name));
      return success([...list]);
    });
    const { user, dialog } = await openNew(false);
    await user.type(dialog.getByLabelText(text.exercise.name), 'Prensa');

    await user.type(dialog.getByRole('textbox', { name: text.exercise.category }), 'Pierna{Enter}');
    await user.type(dialog.getByRole('textbox', { name: text.exercise.equipment }), 'Máquina');
    await user.click(dialog.getByRole('button', { name: text.terms.add }));
    await dialog.findByRole('button', { name: `${text.exercise.equipment} Máquina` });
    await user.click(dialog.getByRole('button', { name: text.exercise.save }));

    await screen.findByText(text.exercise.saved);
    expect(writes().map((call) => call.path)).toEqual(['/exercise-categories', '/exercise-equipment', '/exercises']);
    expect(writes().at(-1)!.body).toEqual({
      name: 'Prensa',
      measure: 'reps_weight',
      categoryId: 'new/exercise-categories',
      equipmentId: 'new/exercise-equipment',
    });
  });

  it('creates the exercise and then uploads its photo', async () => {
    const { user, dialog } = await openNew();

    await user.type(dialog.getByLabelText(text.exercise.name), ' Prensa ');
    await user.upload(dialog.getByLabelText(text.photo.choose), photo());
    expect(dialog.getByRole('img', { name: text.photo.preview })).toHaveAttribute('src', 'blob:preview');
    await user.click(dialog.getByRole('button', { name: text.exercise.save }));

    expect(await screen.findByText(text.exercise.saved)).toBeInTheDocument();
    expect(writes()).toEqual([
      { method: 'POST', path: '/exercises', body: { name: 'Prensa', measure: 'reps_weight', categoryId: 'c1', equipmentId: 'q1' } },
      { method: 'PUT', path: '/exercises/e1/image', body: expect.any(FormData) },
    ]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks how it is measured, reps and weight by default, and sends the choice', async () => {
    const { user, dialog } = await openNew();
    await user.type(dialog.getByLabelText(text.exercise.name), 'Plancha');
    expect(dialog.getByRole('button', { name: new RegExp(text.exercise.measureRepsWeight) })).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: new RegExp(text.exercise.measure) }));
    await user.click(await screen.findByRole('option', { name: text.exercise.measureTime }));
    await user.click(dialog.getByRole('button', { name: text.exercise.save }));

    await screen.findByText(text.exercise.saved);
    expect(writes()[0]).toMatchObject({ method: 'POST', path: '/exercises', body: { name: 'Plancha', measure: 'time' } });
  });

  it('suggests time for a cardio category until she chooses', async () => {
    const { user, dialog } = await openNew();
    await user.click(dialog.getByRole('button', { name: new RegExp(text.exercise.category) }));
    await user.click(await screen.findByRole('option', { name: 'Cardio' }));
    expect(dialog.getByRole('button', { name: new RegExp(`${text.exercise.measure}.*${text.exercise.measureTime}`) })).toBeInTheDocument();
  });

  it('keeps the saved exercise when only the photo fails, so a retry does not create it twice', async () => {
    serve((call) => (call.method === 'PUT' ? failure(502, 'boom') : undefined));
    const { user, dialog } = await openNew();
    await user.type(dialog.getByLabelText(text.exercise.name), 'Prensa');
    await user.upload(dialog.getByLabelText(text.photo.choose), photo());

    await user.click(dialog.getByRole('button', { name: text.exercise.save }));

    const edit = within(await screen.findByRole('dialog', { name: text.exercise.editTitle }));
    expect(edit.getByText(text.photo.failed)).toBeInTheDocument();
    serve();
    await user.click(edit.getByRole('button', { name: text.exercise.save }));

    await screen.findByText(text.exercise.saved);
    expect(writes().map((call) => `${call.method} ${call.path}`)).toEqual(['PATCH /exercises/e1', 'PUT /exercises/e1/image']);
  });

  it('refuses a file that is not an accepted image', async () => {
    const { dialog } = await openNew();

    await userEvent.setup({ applyAccept: false }).upload(dialog.getByLabelText(text.photo.choose), photo('image/heic'));

    expect(dialog.getByText(text.photo.wrongType)).toBeInTheDocument();
  });

  it('puts a repeated name next to the name', async () => {
    serve((call) => (call.method === 'POST' ? failure(409, 'Ya tienes un ejercicio con ese nombre.') : undefined));
    const { user, dialog } = await openNew();

    await user.type(dialog.getByLabelText(text.exercise.name), 'Sentadilla con barra');
    await user.click(dialog.getByRole('button', { name: text.exercise.save }));

    await waitFor(() => expect(dialog.getByLabelText(text.exercise.name)).toHaveAccessibleDescription('Ya tienes un ejercicio con ese nombre.'));
  });

  it('removes the photo when saving, and archives', async () => {
    serve((call) => (call.method === 'GET' && call.path === '/exercises' ? page([{ ...squat, imageUrl: 'https://x.test/a.png' }]) : undefined));
    const user = await show();
    await user.click(screen.getByRole('button', { name: /Sentadilla/ }));
    const dialog = within(screen.getByRole('dialog'));

    await user.click(dialog.getByRole('button', { name: text.photo.remove }));
    await user.click(dialog.getByRole('button', { name: text.exercise.archive }));

    expect(await screen.findByText(text.exercise.archivedDone)).toBeInTheDocument();
    expect(writes()).toEqual([
      { method: 'PATCH', path: '/exercises/e1', body: { name: squat.name, measure: 'reps_weight', categoryId: 'c1', equipmentId: 'q1', active: false } },
      { method: 'DELETE', path: '/exercises/e1/image', body: undefined },
    ]);
  });
});

describe('categories and equipment', () => {
  const openTerms = async () => {
    const user = await show();
    await user.click(screen.getByRole('button', { name: text.exercises.terms }));
    return { user, dialog: within(screen.getByRole('dialog', { name: text.terms.title })) };
  };
  const row = (dialog: ReturnType<typeof within>, name: string) => within(dialog.getByText(name).closest('li')!);

  it('counts the exercises of each one, archived terms included', async () => {
    const { dialog } = await openTerms();

    expect(await row(dialog, 'Cuádriceps').findByText('1 ejercicio')).toBeInTheDocument();
    expect(row(dialog, 'Cuello').getByText('0 ejercicios · Archivado')).toBeInTheDocument();
  });

  it('adds, renames in the same row and archives', async () => {
    const { user, dialog } = await openTerms();

    await user.type(dialog.getByRole('textbox', { name: text.terms.categories.placeholder }), 'Glúteo{Enter}');
    await user.click(dialog.getByRole('button', { name: text.terms.rename('Femoral') }));
    await user.clear(dialog.getByRole('textbox', { name: text.terms.newName }));
    await user.type(dialog.getByRole('textbox', { name: text.terms.newName }), 'Isquios{Enter}');
    await user.click(await dialog.findByRole('button', { name: text.terms.restore('Cuello') }));

    await waitFor(() =>
      expect(writes()).toEqual([
        { method: 'POST', path: '/exercise-categories', body: { name: 'Glúteo' } },
        { method: 'PATCH', path: '/exercise-categories/c2', body: { name: 'Isquios' } },
        { method: 'PATCH', path: '/exercise-categories/c3', body: { active: true } },
      ]),
    );
  });

  it('shows a repeated name next to the field, and Escape only cancels the renaming', async () => {
    serve((call) => (call.method === 'POST' ? failure(409, 'Ya tienes un equipo con ese nombre.') : undefined));
    const { user, dialog } = await openTerms();
    await user.click(dialog.getByRole('button', { name: text.terms.equipment.tab }));

    await user.type(dialog.getByRole('textbox', { name: text.terms.equipment.placeholder }), 'Barra{Enter}');
    expect(await dialog.findByText('Ya tienes un equipo con ese nombre.')).toBeInTheDocument();

    await user.click(dialog.getByRole('button', { name: text.terms.rename('Polea') }));
    await user.keyboard('{Escape}');

    expect(dialog.queryByRole('textbox', { name: text.terms.newName })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: text.terms.title })).toBeInTheDocument();
  });
});
