import type { DietTemplateDto, RoutineTemplateDto } from '@app/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { messages } from '@/lib/messages/es-MX';
import { failure, success } from '@/test/apiResponses';
import { LibraryView } from '../LibraryView';

vi.mock('next/navigation', async () => {
  const { router, useSearchParams } = await import('@/test/navigation');
  return { usePathname: () => '/biblioteca', useRouter: () => router, useSearchParams };
});

const list = messages.library.templates;
const form = messages.library.template;

const exercise = {
  exerciseId: 'e1',
  nameSnapshot: 'Sentadilla',
  categoryNameSnapshot: 'Piernas',
  equipmentNameSnapshot: 'Barra',
  measure: 'reps_weight' as const,
  series: [{ type: 'working' as const, reps: '10', load: '20 kg', durationSeconds: null }],
  rest: 90,
  notes: '',
};
const strength: RoutineTemplateDto = {
  id: 'r1',
  name: 'Fuerza 3 días',
  baseWeek: [
    { weekday: 'mon', title: 'Pierna', exercises: [exercise, exercise] },
    { weekday: 'wed', title: 'Empuje', exercises: [exercise] },
  ],
};
const cut: DietTemplateDto = {
  id: 'd1',
  name: 'Definición',
  notes: '',
  days: [{ weekday: 'mon', meals: [{ name: 'Desayuno', items: [{ foodName: 'Avena', portion: '1 taza' }], notes: '' }] }],
};

type Call = { method: string; path: string; body: unknown };
let calls: Call[] = [];

const page = (items: unknown[]) =>
  new Response(JSON.stringify({ status: 'success', message: 'OK', data: items, meta: { total: items.length, page: 1, limit: 20, pages: 1 } }));

const serve = (override: (call: Call) => Response | undefined = () => undefined) => {
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit) => {
      const url = new URL(input, 'http://localhost');
      const call: Call = {
        method: init.method ?? 'GET',
        path: url.pathname.replace('/api/v1', ''),
        body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
      };
      calls.push(call);
      const custom = override(call);
      if (custom) return custom;
      if (call.method === 'GET' && call.path === '/routine-templates') return page([strength]);
      if (call.method === 'GET' && call.path === '/diet-templates') return page([cut]);
      if (call.path.startsWith('/exercises')) return success([]);
      if (call.path.startsWith('/exercise-')) return success([]);
      if (call.method !== 'GET') return success(strength);
      return failure(404, 'No encontramos eso.');
    }),
  );
};

const writes = () => calls.filter((call) => call.method !== 'GET').map(({ method, path, body }) => ({ method, path, body }));

const show = async () => {
  window.history.replaceState(null, '', '/biblioteca?vista=plantillas');
  render(
    <ToastProvider>
      <LibraryView />
    </ToastProvider>,
  );
  const user = userEvent.setup();
  await screen.findByRole('button', { name: /Fuerza 3 días/ });
  return user;
};

beforeEach(() => serve());
afterEach(() => vi.unstubAllGlobals());

describe('templates in the library', () => {
  it('lists the routines with their days and exercises, and the diets with their meals', async () => {
    const user = await show();
    expect(screen.getByRole('button', { name: /Fuerza 3 días/ })).toHaveTextContent('2 días · 3 ejercicios');

    await user.click(screen.getByRole('button', { name: list.diet }));

    expect(await screen.findByRole('button', { name: /Definición/ })).toHaveTextContent('1 día · 1 comida');
    expect(screen.queryByRole('button', { name: /Fuerza 3 días/ })).not.toBeInTheDocument();
  });

  it('asks for a name before creating, then sends it', async () => {
    const user = await show();
    await user.click(screen.getByRole('button', { name: list.new }));
    const dialog = within(screen.getByRole('dialog', { name: form.newRoutine }));

    await user.click(dialog.getByRole('button', { name: form.save }));
    expect(await dialog.findByText(form.missingName)).toBeInTheDocument();
    expect(writes()).toEqual([]);

    await user.type(dialog.getByLabelText(form.name), '  Base  ');
    await user.click(dialog.getByRole('button', { name: form.save }));

    expect(await screen.findByText(form.saved)).toBeInTheDocument();
    expect(writes()).toEqual([{ method: 'POST', path: '/routine-templates', body: { name: 'Base', baseWeek: [] } }]);
  });

  it('edits the name of a template and keeps its week', async () => {
    const user = await show();
    await user.click(screen.getByRole('button', { name: /Fuerza 3 días/ }));
    const dialog = within(screen.getByRole('dialog', { name: form.editRoutine }));

    const name = await dialog.findByDisplayValue('Fuerza 3 días');
    await user.clear(name);
    await user.type(name, 'Fuerza 4 días');
    await user.click(dialog.getByRole('button', { name: form.save }));

    expect(await screen.findByText(form.saved)).toBeInTheDocument();
    const [write] = writes();
    expect(write).toMatchObject({ method: 'PATCH', path: '/routine-templates/r1', body: { name: 'Fuerza 4 días' } });
    expect((write!.body as { baseWeek: unknown[] }).baseWeek).toHaveLength(2);
  });

  it('shows a repeated name next to the field', async () => {
    serve((call) => (call.method === 'POST' ? failure(409, 'Ya tienes una plantilla con ese nombre.') : undefined));
    const user = await show();
    await user.click(screen.getByRole('button', { name: list.new }));
    const dialog = within(screen.getByRole('dialog', { name: form.newRoutine }));

    await user.type(dialog.getByLabelText(form.name), 'Fuerza 3 días');
    await user.click(dialog.getByRole('button', { name: form.save }));

    expect(await dialog.findByText('Ya tienes una plantilla con ese nombre.')).toBeInTheDocument();
  });

  it('asks before deleting', async () => {
    const user = await show();
    await user.click(screen.getByRole('button', { name: /Fuerza 3 días/ }));
    const dialog = within(screen.getByRole('dialog', { name: form.editRoutine }));

    await user.click(await dialog.findByRole('button', { name: form.remove }));
    expect(writes()).toEqual([]);
    const confirm = within(screen.getByRole('dialog', { name: form.confirmRemove.title('Fuerza 3 días') }));
    await user.click(confirm.getByRole('button', { name: form.confirmRemove.confirm }));

    expect(await screen.findByText(form.confirmRemove.done)).toBeInTheDocument();
    expect(writes()).toEqual([{ method: 'DELETE', path: '/routine-templates/r1', body: undefined }]);
  });

  it('asks before leaving with changes', async () => {
    const user = await show();
    await user.click(screen.getByRole('button', { name: list.new }));
    const dialog = within(screen.getByRole('dialog', { name: form.newRoutine }));

    await user.type(dialog.getByLabelText(form.name), 'Algo');
    await user.click(dialog.getByRole('button', { name: messages.common.cancel }));

    expect(await screen.findByText(form.discard.text)).toBeInTheDocument();
  });
});
