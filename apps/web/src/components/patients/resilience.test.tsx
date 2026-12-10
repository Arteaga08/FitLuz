import type { PatientDetail } from '@app/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeaderSubtitleProvider, useCurrentSubtitle } from '@/components/shell/headerSubtitle';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { failure, success } from '@/test/apiResponses';
import { PatientList } from './PatientList';
import { PatientsProvider } from './PatientsProvider';

vi.mock('next/navigation', async () => {
  const { router, useSearchParams } = await import('@/test/navigation');
  return { usePathname: () => '/pacientes', useRouter: () => router, useSearchParams };
});

const ana: PatientDetail = {
  id: 'a1',
  firstName: 'Ana',
  lastName: 'López',
  phone: '+525512345678',
  email: '',
  goal: 'Bajar grasa',
  status: 'inactive',
  tagIds: [],
  consentStatus: 'pending',
  createdAt: '2026-11-01T00:00:00.000Z',
  birthDate: '1994-03-14',
  sex: 'female',
  heightCm: 164,
  injuries: '',
  allergies: '',
  conditions: '',
  notes: '',
  consent: null,
};

type Handler = (method: string, path: string, query: URLSearchParams) => Response | Promise<Response> | undefined;

const page = (items: unknown[], total = items.length) =>
  new Response(
    JSON.stringify({ status: 'success', message: 'OK', data: items, meta: { total, page: 1, limit: 20, pages: 1 } }),
  );

const serve = (override: Handler = () => undefined) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit) => {
      const url = new URL(input, 'http://localhost');
      const method = init.method ?? 'GET';
      const path = url.pathname.replace('/api/v1', '');
      const custom = await override(method, path, url.searchParams);
      if (custom) return custom;
      if (method === 'GET' && path === '/patients') return page([ana]);
      if (path === '/tags') return success([]);
      if (method === 'GET' && path === '/patients/a1') return success(ana);
      if (path === '/patients/a1/balance') return success({ pendingCents: 0, pendingCount: 0 });
      if (path === '/patients/a1/consents') return success([]);
      return failure(404, 'No encontramos eso.');
    }),
  );
};

// A response that arrives only when the test says so.
const held = () => {
  let release: (response: Response) => void = () => {};
  const response = new Promise<Response>((resolve) => {
    release = resolve;
  });
  return { response, release };
};

const Subtitle = () => <p data-testid="subtitle">{useCurrentSubtitle()}</p>;

const show = () =>
  render(
    <ToastProvider>
      <HeaderSubtitleProvider>
        <PatientsProvider>
          <Subtitle />
          <PatientList />
        </PatientsProvider>
      </HeaderSubtitleProvider>
    </ToastProvider>,
  );

const openFile = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: /Ana López/ }));
  const file = within(await screen.findByRole('dialog', { name: 'Ana López' }));
  await user.click(await file.findByRole('tab', { name: 'Datos' }));
  return file;
};

beforeEach(() => {
  window.history.replaceState(null, '', '/pacientes');
  serve();
});
afterEach(() => vi.unstubAllGlobals());

describe('while a request is on its way', () => {
  it('does not let a delete be cancelled halfway', async () => {
    const user = userEvent.setup();
    const slow = held();
    serve((method) => (method === 'DELETE' ? slow.response : undefined));
    show();
    const file = await openFile(user);

    await user.click(await file.findByRole('button', { name: 'Borrar paciente' }));
    const confirm = within(screen.getByRole('dialog', { name: '¿Borrar a este paciente?' }));
    await user.click(confirm.getByRole('button', { name: 'Borrar para siempre' }));

    expect(confirm.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(confirm.getByRole('button', { name: 'Cerrar' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: '¿Borrar a este paciente?' })).toBeInTheDocument();

    slow.release(success());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('does not let the new patient form be closed while saving', async () => {
    const user = userEvent.setup();
    const slow = held();
    serve((method) => (method === 'POST' ? slow.response : undefined));
    show();
    await user.click(screen.getByRole('button', { name: 'Nuevo paciente' }));
    const form = within(screen.getByRole('dialog', { name: 'Nuevo paciente' }));
    await user.type(form.getByRole('textbox', { name: 'Nombre' }), 'Ana');
    await user.type(form.getByRole('textbox', { name: 'Apellidos' }), 'López');
    await user.type(form.getByRole('textbox', { name: 'Teléfono' }), '55 1234 5678');
    await user.click(form.getByRole('button', { name: /Fecha de nacimiento/ }));
    await user.click(form.getByRole('button', { name: '1994' }));
    await user.click(form.getByRole('button', { name: 'Marzo' }));
    await user.click(form.getByRole('button', { name: '14 de marzo de 1994' }));
    await user.click(form.getByRole('button', { name: /Sexo/ }));
    await user.click(form.getByRole('option', { name: 'Mujer' }));
    await user.type(form.getByRole('textbox', { name: 'Estatura (cm)' }), '164');
    await user.click(form.getByRole('button', { name: 'Guardar paciente' }));

    expect(form.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(form.getByRole('button', { name: 'Cerrar' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Nuevo paciente' })).toBeInTheDocument();
  });
});

describe('record', () => {
  it('keeps what was typed when looking at another tab', async () => {
    const user = userEvent.setup();
    show();
    const file = await openFile(user);

    await user.click(await file.findByRole('button', { name: 'Editar' }));
    await user.type(file.getByRole('textbox', { name: 'Notas' }), 'Prefiere entrenar temprano');
    await user.click(file.getByRole('tab', { name: 'Consentimiento' }));
    expect(file.queryByRole('textbox', { name: 'Notas' })).not.toBeInTheDocument();
    await user.click(file.getByRole('tab', { name: 'Datos' }));

    expect(file.getByRole('textbox', { name: 'Notas' })).toHaveValue('Prefiere entrenar temprano');
  });

  it('reads the consent state again when its tab opens', async () => {
    const user = userEvent.setup();
    let accepted = false;
    serve((method, path) =>
      method === 'GET' && path === '/patients/a1'
        ? success(accepted ? { ...ana, consentStatus: 'accepted', consent: { noticeVersion: 3, acceptedAt: ana.createdAt } } : ana)
        : undefined,
    );
    show();
    const file = await openFile(user);

    accepted = true;
    await user.click(file.getByRole('tab', { name: 'Consentimiento' }));

    expect(await file.findByText('Versión 3 del aviso de privacidad')).toBeInTheDocument();
  });

  it('closes by going back, so one more "back" leaves the list', async () => {
    const user = userEvent.setup();
    const back = vi.spyOn(window.history, 'back');
    show();
    const file = await openFile(user);

    await user.click(file.getByRole('button', { name: 'Cerrar' }));

    expect(back).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(window.location.search).toBe('');
    back.mockRestore();
  });
});

describe('list', () => {
  it('keeps the rows when "Mostrar más" fails', async () => {
    const user = userEvent.setup();
    let fail = true;
    serve((_method, path, query) => {
      if (path !== '/patients') return undefined;
      if (query.get('page') !== '2') return page([ana], 2);
      return fail ? failure(500, 'boom') : page([{ ...ana, id: 'b2', firstName: 'Beto' }], 2);
    });
    show();

    await user.click(await screen.findByRole('button', { name: 'Mostrar más' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal de nuestro lado.');
    expect(screen.getByRole('button', { name: /Ana López/ })).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    expect(await screen.findByRole('button', { name: /Beto López/ })).toBeInTheDocument();
  });

  it('updates the header count even with a search written', async () => {
    const user = userEvent.setup();
    let total = 2;
    serve((method, path, query) => {
      if (method === 'DELETE') {
        total = 1;
        return success();
      }
      return path === '/patients' ? page([ana], query.get('search') ? 1 : total) : undefined;
    });
    show();
    await user.type(screen.getByRole('searchbox', { name: 'Buscar paciente' }), 'ana');
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes('search=ana'))).toBe(true));
    const file = await openFile(user);

    await user.click(await file.findByRole('button', { name: 'Borrar paciente' }));
    await user.click(screen.getByRole('button', { name: 'Borrar para siempre' }));

    await waitFor(() => expect(screen.getByTestId('subtitle')).toHaveTextContent(/^1 /));
  });
});
