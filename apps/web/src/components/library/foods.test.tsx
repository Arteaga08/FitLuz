import type { FoodDto } from '@app/shared';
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

const list = messages.library.foods;
const form = messages.library.food;

const beans: FoodDto = { id: 'f1', name: 'Frijoles', defaultPortion: '1/2 taza' };
const egg: FoodDto = { id: 'f2', name: 'Huevo', defaultPortion: '' };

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
      if (call.method === 'GET' && call.path === '/foods') return page([beans, egg]);
      if (call.path.startsWith('/foods')) return success(beans);
      return failure(404, 'No encontramos eso.');
    }),
  );
};

const writes = () => calls.filter((call) => call.method !== 'GET').map(({ method, path, body }) => ({ method, path, body }));

const mount = () => {
  render(
    <ToastProvider>
      <LibraryView />
    </ToastProvider>,
  );
  return userEvent.setup();
};

const show = async () => {
  const user = mount();
  await screen.findByRole('button', { name: /Frijoles/ });
  return user;
};

const open = async (name: RegExp | string, title: string) => {
  const user = await show();
  await user.click(screen.getByRole('button', { name }));
  return { user, dialog: within(screen.getByRole('dialog', { name: title })) };
};

beforeEach(() => {
  window.history.replaceState(null, '', '/biblioteca?vista=alimentos');
  serve();
});
afterEach(() => vi.unstubAllGlobals());

describe('food list', () => {
  it('shows each food with its usual portion', async () => {
    await show();

    expect(screen.getByRole('button', { name: /Frijoles/ })).toHaveTextContent('1/2 taza');
    expect(screen.getByRole('button', { name: /Huevo/ })).toHaveTextContent(list.noPortion);
  });

  it('searches', async () => {
    const user = await show();

    await user.type(screen.getByRole('searchbox', { name: list.search }), ' frij ');

    await waitFor(() => expect(calls.at(-1)!.query.get('search')).toBe('frij'));
  });

  it('says there are no foods, or that nothing matches', async () => {
    serve(() => page([]));
    const user = mount();

    expect(await screen.findByText(list.empty)).toBeInTheDocument();
    await user.type(screen.getByRole('searchbox'), 'zzz');

    expect(await screen.findByText(list.noMatch)).toBeInTheDocument();
  });

  it('adds the next page', async () => {
    serve((call) => (call.query.get('page') === '2' ? page([{ ...egg, name: 'Tortilla' }], 21) : page([beans], 21)));
    const user = await show();

    await user.click(screen.getByRole('button', { name: list.more }));

    expect(await screen.findByRole('button', { name: /Tortilla/ })).toBeInTheDocument();
  });
});

describe('food dialog', () => {
  it('asks for the name before sending anything', async () => {
    const { user, dialog } = await open(list.new, form.newTitle);

    await user.click(dialog.getByRole('button', { name: form.save }));

    expect(dialog.getByText(form.missingName)).toBeInTheDocument();
    expect(writes()).toEqual([]);
  });

  it('creates a food without a portion and reads the list again', async () => {
    const { user, dialog } = await open(list.new, form.newTitle);
    const before = calls.length;

    await user.type(dialog.getByLabelText(form.name), ' Avena ');
    await user.click(dialog.getByRole('button', { name: form.save }));

    expect(await screen.findByText(form.saved)).toBeInTheDocument();
    expect(writes()).toEqual([{ method: 'POST', path: '/foods', body: { name: 'Avena', defaultPortion: '' } }]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(calls.slice(before).some((call) => call.method === 'GET')).toBe(true));
  });

  it('edits a food', async () => {
    const { user, dialog } = await open(/Frijoles/, form.editTitle);

    expect(dialog.getByLabelText(form.amount)).toHaveValue('1/2');
    await user.clear(dialog.getByLabelText(form.amount));
    await user.type(dialog.getByLabelText(form.amount), '2{Enter}');

    await screen.findByText(form.saved);
    expect(writes()).toEqual([{ method: 'PATCH', path: '/foods/f1', body: { name: 'Frijoles', defaultPortion: '2 tazas' } }]);
  });

  it('asks for the measure of a number, and saves both together', async () => {
    const { user, dialog } = await open(list.new, form.newTitle);
    await user.type(dialog.getByLabelText(form.name), 'Leche');
    await user.type(dialog.getByLabelText(form.amount), '200{Enter}');

    expect(dialog.getByText(form.portionErrors.missingUnit)).toBeInTheDocument();
    expect(writes()).toEqual([]);

    await user.click(dialog.getByRole('button', { name: new RegExp(`^${form.unit}`) }));
    await user.click(screen.getByRole('option', { name: form.units.milliliter }));
    await user.click(dialog.getByRole('button', { name: form.save }));

    await screen.findByText(form.saved);
    expect(writes()).toEqual([{ method: 'POST', path: '/foods', body: { name: 'Leche', defaultPortion: '200 ml' } }]);
  });

  it('creates the first food from the empty card', async () => {
    serve((call) => (call.method === 'GET' ? page([]) : undefined));
    const user = mount();

    await user.click(await screen.findByRole('button', { name: messages.common.createFirst }));

    expect(screen.getByRole('dialog', { name: form.newTitle })).toBeInTheDocument();
  });

  it('puts a repeated name next to the name', async () => {
    serve((call) => (call.method === 'POST' ? failure(409, 'Ya tienes ese alimento guardado.') : undefined));
    const { user, dialog } = await open(list.new, form.newTitle);

    await user.type(dialog.getByLabelText(form.name), 'Frijoles{Enter}');

    await waitFor(() => expect(dialog.getByLabelText(form.name)).toHaveAccessibleDescription('Ya tienes ese alimento guardado.'));
  });

  it('deletes only after confirming', async () => {
    const { user, dialog } = await open(/Frijoles/, form.editTitle);

    await user.click(dialog.getByRole('button', { name: form.remove }));
    expect(writes()).toEqual([]);
    const confirm = within(screen.getByRole('dialog', { name: form.confirmRemove.title('Frijoles') }));
    await user.click(confirm.getByRole('button', { name: form.confirmRemove.confirm }));

    expect(await screen.findByText(form.confirmRemove.done)).toBeInTheDocument();
    expect(writes()).toEqual([{ method: 'DELETE', path: '/foods/f1', body: undefined }]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('offers no delete on a new food', async () => {
    const { dialog } = await open(list.new, form.newTitle);

    expect(dialog.queryByRole('button', { name: form.remove })).not.toBeInTheDocument();
  });
});
