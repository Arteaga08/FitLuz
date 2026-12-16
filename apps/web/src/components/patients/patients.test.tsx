import type { PatientDetail, PortalAccessDto } from '@app/shared';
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
  email: 'ana@ejemplo.com',
  goal: 'Bajar grasa',
  status: 'active',
  tagIds: ['t1'],
  consentStatus: 'accepted',
  createdAt: '2026-11-01T00:00:00.000Z',
  birthDate: '1994-03-14',
  sex: 'female',
  heightCm: 164,
  injuries: 'Rodilla izquierda',
  allergies: '',
  conditions: '',
  notes: '',
  consent: { noticeVersion: 2, acceptedAt: '2026-11-04T00:42:00.000Z' },
};

const noAccess: PortalAccessDto = {
  status: 'none',
  endReason: null,
  isExpired: false,
  invitationExpiresAt: null,
  accessExpiresAt: null,
  lastLoginAt: null,
};

type Call = { method: string; path: string; query: URLSearchParams; body: Record<string, unknown> };
type Handler = (call: Call) => Response | undefined;

const page = (items: unknown[], total = items.length) =>
  new Response(
    JSON.stringify({ status: 'success', message: 'OK', data: items, meta: { total, page: 1, limit: 20, pages: 1 } }),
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
        body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {},
      };
      calls.push(call);
      const custom = override(call);
      if (custom) return custom;
      const { method, path } = call;
      if (method === 'GET' && path === '/patients') return page([ana]);
      if (path === '/tags') return success([{ id: 't1', name: 'En línea', color: '#6B7280' }]);
      if (method === 'GET' && path === '/patients/a1') return success(ana);
      if (path === '/patients/a1/balance') return success({ pendingCents: 70000, pendingCount: 1 });
      if (path === '/patients/a1/consents') {
        return success([{ noticeVersion: 2, noticeHash: 'h', acceptedAt: '2026-11-04T00:42:00.000Z', ip: '1.1.1.1', userAgent: 'x' }]);
      }
      if (method === 'GET' && path === '/patients/a1/portal-access') return success(noAccess);
      if (method === 'GET' && path === '/patients/a1/workout-logs') return success([]);
      return failure(404, 'No encontramos eso.');
    }),
  );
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

describe('patient list', () => {
  it('shows each patient with phone, goal, tags and consent, and the count in the header', async () => {
    show();

    const row = await screen.findByRole('button', { name: /Ana López/ });
    await waitFor(() => expect(row).toHaveTextContent('+52 55 1234 5678 · Bajar grasa · En línea'));
    expect(row).toHaveTextContent('Consentimiento aceptado');
    expect(screen.getByTestId('subtitle')).toHaveTextContent('1 activo');
  });

  it('asks for the list only once, and the header keeps counting everyone while she searches', async () => {
    const user = userEvent.setup();
    serve((call) => (call.path === '/patients' && call.query.get('search') === 'zz' ? page([]) : undefined));
    show();
    await screen.findByRole('button', { name: /Ana López/ });
    await waitFor(() => expect(screen.getByTestId('subtitle')).toHaveTextContent('1 activo'));
    expect(calls.filter((call) => call.path === '/patients')).toHaveLength(1);

    await user.type(screen.getByRole('searchbox', { name: 'Buscar paciente' }), 'zz');

    expect(await screen.findByText('Nadie coincide con esa búsqueda.')).toBeInTheDocument();
    expect(screen.getByTestId('subtitle')).toHaveTextContent('1 activo');
    // The count was already known: searching asks for the matches only.
    expect(calls.filter((call) => call.path === '/patients')).toHaveLength(2);
  });

  it('counts everyone in a filter first opened with a search written', async () => {
    const user = userEvent.setup();
    serve((call) => {
      if (call.path !== '/patients' || call.query.get('status') !== 'inactive') return undefined;
      return call.query.get('search') ? page([]) : page([ana], 3);
    });
    show();
    await screen.findByRole('button', { name: /Ana López/ });
    await user.type(screen.getByRole('searchbox', { name: 'Buscar paciente' }), 'zz');
    await waitFor(() => expect(calls.at(-1)?.query.get('search')).toBe('zz'));

    await user.click(screen.getByRole('button', { name: 'Inactivos' }));

    await waitFor(() => expect(screen.getByTestId('subtitle')).toHaveTextContent('3 inactivos'));
  });

  it('searches and filters on the server', async () => {
    const user = userEvent.setup();
    serve((call) => (call.path === '/patients' && call.query.get('search') === 'zz' ? page([]) : undefined));
    show();
    await screen.findByRole('button', { name: /Ana López/ });

    await user.type(screen.getByRole('searchbox', { name: 'Buscar paciente' }), 'zz');
    expect(await screen.findByText('Nadie coincide con esa búsqueda.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Inactivos' }));
    await waitFor(() => expect(calls.at(-1)?.query.get('status')).toBe('inactive'));
  });

  it('keeps the rows and the count on screen while the other filter loads, so nothing jumps', async () => {
    const user = userEvent.setup();
    let answer: () => void = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    serve((call) =>
      call.path === '/patients' && call.query.get('status') === 'inactive'
        ? (held.then(() => page([])) as unknown as Response)
        : undefined,
    );
    show();
    await screen.findByRole('button', { name: /Ana López/ });
    await waitFor(() => expect(screen.getByTestId('subtitle')).toHaveTextContent('1 activo'));

    await user.click(screen.getByRole('button', { name: 'Inactivos' }));

    expect(screen.getByRole('button', { name: /Ana López/ })).toBeInTheDocument();
    expect(screen.getByTestId('subtitle')).toHaveTextContent('1 activo');
    expect(screen.queryByLabelText('Cargando tus pacientes')).not.toBeInTheDocument();

    answer();
    expect(await screen.findByText('No tienes pacientes inactivos.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('subtitle')).toHaveTextContent('0 inactivos'));
  });

  it('loads the next page with "Mostrar más"', async () => {
    const user = userEvent.setup();
    serve((call) => {
      if (call.path !== '/patients') return undefined;
      const second = call.query.get('page') === '2';
      return page([second ? { ...ana, id: 'b2', firstName: 'Beto' } : ana], 2);
    });
    show();

    await user.click(await screen.findByRole('button', { name: 'Mostrar más' }));

    expect(await screen.findByRole('button', { name: /Beto López/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ana López/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mostrar más' })).not.toBeInTheDocument();
  });

  const many = (number: number) =>
    Array.from({ length: 20 }, (_, index) => {
      const n = (number - 1) * 20 + index + 1;
      return { ...ana, id: `p${n}`, firstName: `Paciente${n}` };
    });
  const listCalls = () => calls.filter((call) => call.path === '/patients').map((call) => call.query.get('page'));
  const rows = () => within(screen.getByRole('list', { name: /pacientes/i })).getAllByRole('listitem');
  const more = () => screen.getByRole('button', { name: 'Mostrar más' });

  it('asks only for the new page each time', async () => {
    const user = userEvent.setup();
    serve((call) => (call.path === '/patients' ? page(many(Number(call.query.get('page'))), 60) : undefined));
    show();

    await user.click(await screen.findByRole('button', { name: 'Mostrar más' }));
    await screen.findByRole('button', { name: /Paciente21 / });
    await user.click(more());
    await screen.findByRole('button', { name: /Paciente41 / });

    expect(listCalls()).toEqual(['1', '2', '3']);
    expect(rows()).toHaveLength(60);
  });

  it('lists once a patient that moved into the next page', async () => {
    const user = userEvent.setup();
    serve((call) => {
      if (call.path !== '/patients') return undefined;
      const second = call.query.get('page') === '2';
      return page(second ? [many(1)[19], ...many(2)] : many(1), 41);
    });
    show();

    await user.click(await screen.findByRole('button', { name: 'Mostrar más' }));
    await screen.findByRole('button', { name: /Paciente21 / });

    expect(rows()).toHaveLength(40);
  });

  it('keeps the rows when the next page fails, and tries only that page again', async () => {
    const user = userEvent.setup();
    let fail = true;
    serve((call) => {
      if (call.path !== '/patients') return undefined;
      const number = Number(call.query.get('page'));
      return number === 2 && fail ? failure(500, 'boom') : page(many(number), 40);
    });
    show();

    await user.click(await screen.findByRole('button', { name: 'Mostrar más' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal de nuestro lado.');
    expect(rows()).toHaveLength(20);
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    await screen.findByRole('button', { name: /Paciente21 / });

    expect(listCalls()).toEqual(['1', '2', '2']);
    expect(rows()).toHaveLength(40);
  });

  it('drops a next page that arrives after the filter changed', async () => {
    const user = userEvent.setup();
    let answer = () => {};
    serve((call) => {
      if (call.path !== '/patients') return undefined;
      if (call.query.get('status') === 'inactive') return page([], 0);
      if (call.query.get('page') === '1') return page(many(1), 40);
      return new Promise<Response>((resolve) => {
        answer = () => resolve(page(many(2), 40));
      }) as unknown as Response;
    });
    show();

    await user.click(await screen.findByRole('button', { name: 'Mostrar más' }));
    await user.click(screen.getByRole('button', { name: 'Inactivos' }));
    await screen.findByText('No tienes pacientes inactivos.');
    answer();

    await waitFor(() => expect(screen.getByTestId('subtitle')).toHaveTextContent('0 inactivos'));
    expect(screen.queryByRole('button', { name: /Paciente21 / })).not.toBeInTheDocument();
  });

  it('reloads every page on screen after a patient changes', async () => {
    const user = userEvent.setup();
    serve((call) => {
      if (call.method === 'PATCH') return success(ana);
      if (call.path !== '/patients') return undefined;
      const number = Number(call.query.get('page'));
      return page(number === 1 ? [ana, ...many(1).slice(1)] : many(number), 40);
    });
    show();
    await user.click(await screen.findByRole('button', { name: 'Mostrar más' }));
    await screen.findByRole('button', { name: /Paciente21 / });

    const file = await openFile(user);
    await user.click(file.getByRole('button', { name: /Editar/ }));
    await user.click(file.getByRole('button', { name: /Guardar/ }));

    await waitFor(() => expect(listCalls()).toEqual(['1', '2', '1', '2']));
  });

  it('offers to try again when the list cannot load', async () => {
    const user = userEvent.setup();
    let fail = true;
    serve((call) => (call.path === '/patients' && fail ? failure(500, 'boom') : undefined));
    show();

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal de nuestro lado.');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));

    expect(await screen.findByRole('button', { name: /Ana López/ })).toBeInTheDocument();
  });
});

describe('new patient', () => {
  const openForm = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Nuevo paciente' }));
    const box = within(screen.getByRole('dialog', { name: 'Nuevo paciente' }));
    await box.findByRole('button', { name: 'Guardar paciente' });
    return box;
  };

  it('marks what is missing and sends nothing', async () => {
    const user = userEvent.setup();
    show();
    const form = await openForm(user);

    await user.click(form.getByRole('button', { name: 'Guardar paciente' }));

    expect(form.getByText('Escribe el nombre.')).toBeInTheDocument();
    expect(form.getByText('Elige la fecha de nacimiento.')).toBeInTheDocument();
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0);
  });

  it('saves and opens the record on Datos', async () => {
    const user = userEvent.setup();
    serve((call) => (call.method === 'POST' && call.path === '/patients' ? success(ana) : undefined));
    show();
    const form = await openForm(user);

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

    const file = within(await screen.findByRole('dialog', { name: 'Ana López' }));
    expect(await file.findByRole('tab', { name: 'Datos' })).toHaveAttribute('aria-selected', 'true');
    expect(file.getByRole('status')).toHaveTextContent('Paciente guardado.');
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({
      phone: '+525512345678',
      birthDate: '1994-03-14',
      sex: 'female',
      heightCm: 164,
    });
  });
});

describe('record', () => {
  it('opens on Seguimiento from the list', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: /Ana López/ }));
    const file = within(await screen.findByRole('dialog', { name: 'Ana López' }));

    expect(await file.findByRole('tab', { name: 'Seguimiento' })).toHaveAttribute('aria-selected', 'true');
    expect(window.location.search).toBe('?expediente=a1');
  });

  it('shows the header with goal, states, debt and WhatsApp', async () => {
    const user = userEvent.setup();
    show();
    const file = await openFile(user);

    expect(file.getByText(/años · Bajar grasa/)).toBeInTheDocument();
    expect(file.getByText('Activo')).toBeInTheDocument();
    expect(await file.findByText('Debe $700')).toBeInTheDocument();
    expect(file.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', 'https://wa.me/525512345678');
    expect(await file.findByText('Rodilla izquierda')).toBeInTheDocument();
    expect(window.location.search).toBe('?expediente=a1&pestana=datos');
  });

  it('says so when the patient does not exist', async () => {
    window.history.replaceState(null, '', '/pacientes?expediente=nadie');
    serve((call) => (call.path === '/patients/nadie' ? failure(404, 'No encontramos a ese paciente.') : undefined));
    show();

    const file = within(await screen.findByRole('dialog', { name: 'Expediente' }));
    expect(await file.findByRole('alert')).toHaveTextContent('No encontramos a ese paciente.');
  });

  it('saves the edited data', async () => {
    const user = userEvent.setup();
    serve((call) => (call.method === 'PATCH' ? success({ ...ana, goal: 'Ganar músculo' }) : undefined));
    show();
    const file = await openFile(user);

    await user.click(await file.findByRole('button', { name: 'Editar' }));
    const goal = file.getByRole('textbox', { name: 'Objetivo' });
    await user.clear(goal);
    await user.type(goal, 'Ganar músculo');
    await user.click(file.getByRole('button', { name: 'Guardar cambios' }));

    expect(await file.findByText(/años · Ganar músculo/)).toBeInTheDocument();
    expect(file.getByRole('status')).toHaveTextContent('Cambios guardados.');
    expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({ goal: 'Ganar músculo', tagIds: ['t1'] });
  });

  it('asks before deactivating and only then offers to delete', async () => {
    const user = userEvent.setup();
    serve((call) => (call.path === '/patients/a1/status' ? success({ ...ana, status: 'inactive' }) : undefined));
    show();
    const file = await openFile(user);

    expect(file.queryByRole('button', { name: 'Borrar paciente' })).not.toBeInTheDocument();
    await user.click(await file.findByRole('button', { name: 'Desactivar paciente' }));
    const confirm = within(screen.getByRole('dialog', { name: '¿Desactivar a este paciente?' }));
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
    await user.click(confirm.getByRole('button', { name: 'Desactivar' }));

    expect(await file.findByRole('button', { name: 'Borrar paciente' })).toBeInTheDocument();
    expect(file.getByText('Inactivo')).toBeInTheDocument();
  });

  it('keeps the confirmation open with the reason when the API refuses to delete', async () => {
    const user = userEvent.setup();
    const refusal = 'Para eliminar a un paciente primero márcalo como inactivo.';
    serve((call) => {
      if (call.method === 'DELETE') return failure(409, refusal);
      return call.path === '/patients/a1' ? success({ ...ana, status: 'inactive' }) : undefined;
    });
    show();
    const file = await openFile(user);

    await user.click(await file.findByRole('button', { name: 'Borrar paciente' }));
    const confirm = within(screen.getByRole('dialog', { name: '¿Borrar a este paciente?' }));
    await user.click(confirm.getByRole('button', { name: 'Borrar para siempre' }));

    expect(await confirm.findByRole('alert')).toHaveTextContent(refusal);
    expect(screen.getByRole('dialog', { name: 'Ana López' })).toBeInTheDocument();
  });

  it('closes after deleting', async () => {
    const user = userEvent.setup();
    serve((call) => {
      if (call.method === 'DELETE') return success();
      return call.path === '/patients/a1' ? success({ ...ana, status: 'inactive' }) : undefined;
    });
    show();
    const file = await openFile(user);

    await user.click(await file.findByRole('button', { name: 'Borrar paciente' }));
    await user.click(screen.getByRole('button', { name: 'Borrar para siempre' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(window.location.search).toBe('');
    expect(screen.getByRole('status')).toHaveTextContent('Paciente borrado.');
  });
});

describe('consent tab', () => {
  it('shows the history without IP or browser, and generates a link to share', async () => {
    const user = userEvent.setup();
    serve((call) =>
      call.path === '/patients/a1/consent-link'
        ? success({ url: 'http://localhost:3100/consentimiento/abc', expiresAt: '2026-12-16T18:00:00.000Z' })
        : undefined,
    );
    show();
    const file = await openFile(user);
    await user.click(file.getByRole('tab', { name: 'Consentimiento' }));

    expect(await file.findByText('3 de noviembre de 2026, 18:42')).toBeInTheDocument();
    expect(file.queryByText(/1\.1\.1\.1/)).not.toBeInTheDocument();
    await user.click(file.getByRole('button', { name: 'Generar enlace' }));

    expect(await file.findByRole('textbox', { name: 'Enlace' })).toHaveValue('http://localhost:3100/consentimiento/abc');
    expect(file.getByRole('link', { name: 'Enviar por WhatsApp' }).getAttribute('href')).toContain('wa.me/525512345678?text=');
    expect(file.getByText(/vence el 16 de diciembre/)).toBeInTheDocument();
  });

  it('shows the reason next to the button when there is no notice yet', async () => {
    const user = userEvent.setup();
    const refusal = 'Publica el aviso de privacidad antes de generar enlaces.';
    serve((call) => (call.path === '/patients/a1/consent-link' ? failure(409, refusal) : undefined));
    show();
    const file = await openFile(user);
    await user.click(file.getByRole('tab', { name: 'Consentimiento' }));

    await user.click(file.getByRole('button', { name: 'Generar enlace' }));

    expect(await file.findByRole('alert')).toHaveTextContent(refusal);
  });
});

describe('library tab', () => {
  const openTab = async (user: ReturnType<typeof userEvent.setup>) => {
    const file = await openFile(user);
    await user.click(file.getByRole('tab', { name: 'Libreta' }));
    return file;
  };

  it('invites and shows the link, then only offers to revoke', async () => {
    const user = userEvent.setup();
    let status: PortalAccessDto['status'] = 'none';
    serve((call) => {
      if (call.path === '/patients/a1/portal-access/invitation') {
        status = 'invited';
        return success({ url: 'http://localhost:3100/mi-libreta/invitacion/abc', expiresAt: '2026-12-16T18:00:00.000Z' });
      }
      return call.path === '/patients/a1/portal-access' ? success({ ...noAccess, status }) : undefined;
    });
    show();
    const file = await openTab(user);

    await user.click(await file.findByRole('button', { name: 'Invitar a la libreta' }));

    expect(await file.findByRole('textbox', { name: 'Enlace' })).toHaveValue('http://localhost:3100/mi-libreta/invitacion/abc');
    expect(file.getByText('Invitación enviada')).toBeInTheDocument();
    expect(file.queryByRole('button', { name: 'Invitar a la libreta' })).not.toBeInTheDocument();
    expect(file.getByRole('button', { name: 'Revocar acceso' })).toBeInTheDocument();
  });

  it('asks before revoking', async () => {
    const user = userEvent.setup();
    let status: PortalAccessDto['status'] = 'active';
    serve((call) => {
      if (call.method === 'DELETE') {
        status = 'revoked';
        return success();
      }
      return call.path === '/patients/a1/portal-access' ? success({ ...noAccess, status }) : undefined;
    });
    show();
    const file = await openTab(user);

    await user.click(await file.findByRole('button', { name: 'Revocar acceso' }));
    expect(calls.some((call) => call.method === 'DELETE')).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Revocar' }));

    expect(await file.findByText('Acceso revocado')).toBeInTheDocument();
  });

  it('shows why an invitation was refused', async () => {
    const user = userEvent.setup();
    const refusal = 'Falta que el paciente acepte el aviso de privacidad vigente.';
    serve((call) => (call.method === 'POST' ? failure(409, refusal) : undefined));
    show();
    const file = await openTab(user);

    await user.click(await file.findByRole('button', { name: 'Invitar a la libreta' }));

    expect(await file.findByRole('alert')).toHaveTextContent(refusal);
  });
});
