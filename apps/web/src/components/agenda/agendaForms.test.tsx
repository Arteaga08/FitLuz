import type { CalendarEventDto } from '@app/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { failure, success } from '@/test/apiResponses';
import { AgendaProvider, useAgendaActions } from './AgendaProvider';
import { AgendaView } from './AgendaView';

vi.mock('next/navigation', async () => await import('@/test/navigation'));
vi.mock('@/components/patients/PatientsProvider', () => ({ usePatientActions: () => ({ revision: 0 }) }));

const labels = [
  { id: 'l1', name: 'Primera consulta', color: '#2563EB', active: true, isCustom: false },
  { id: 'l2', name: 'Seguimiento', color: '#16A34A', active: true, isCustom: false },
  { id: 'l3', name: 'Pendiente', color: '#6B7280', active: true, isCustom: false },
];

const event = (changes: Partial<CalendarEventDto>): CalendarEventDto => ({
  id: 'e1',
  kind: 'task',
  labelId: 'l3',
  patientId: null,
  patientName: null,
  title: 'Pedir báscula',
  notes: '',
  startAt: '2026-12-08T06:00:00.000Z',
  endAt: null,
  allDay: true,
  date: '2026-12-08',
  status: 'open',
  feeCents: null,
  paymentStatus: null,
  paidAt: null,
  reminders: { dayBeforeSentAt: null, twoHoursSentAt: null, leadSentAt: null, taskStartSentAt: null },
  createdAt: '2026-12-01T00:00:00.000Z',
  ...changes,
});

let events: CalendarEventDto[];
let answer: (method: string, url: string) => Response | undefined;
const fetchMock = vi.fn();
const sent = (method: string) =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === method)
    .map(([url, init]) => [String(url).replace('/api/v1', ''), JSON.parse(String(init.body))]);

const Plus = () => {
  const { newAppointment, newTask } = useAgendaActions();
  return (
    <>
      <button type="button" onClick={() => newAppointment()}>
        más cita
      </button>
      <button type="button" onClick={newTask}>
        más pendiente
      </button>
    </>
  );
};

const show = async () => {
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <AgendaProvider>
        <Plus />
        <AgendaView />
      </AgendaProvider>
    </ToastProvider>,
  );
  await screen.findByRole('heading', { name: '7 al 13 de diciembre' });
  await screen.findByRole('button', { name: 'Nueva cita, 8 de diciembre a las 11:00' });
  return user;
};

const dialog = (name: string) => within(screen.getByRole('dialog', { name }));
const choose = async (user: ReturnType<typeof userEvent.setup>, field: RegExp, option: string) => {
  await user.click(screen.getByRole('button', { name: field }));
  await user.click(screen.getByRole('option', { name: option }));
};
const pickPatient = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByRole('combobox', { name: /^Paciente/ }), 'ana');
  await user.click(await screen.findByRole('option', { name: 'Prueba Ana' }));
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-08T17:00:00Z') });
  events = [];
  answer = () => undefined;
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const own = answer(init?.method ?? 'GET', url);
    if (own) return own;
    if (url.includes('/calendar-labels')) return success(labels);
    if (url.includes('/settings')) return success({ defaultFeeCents: 70000 });
    if (url.includes('/patients?')) return success([{ id: 'p1', firstName: 'Prueba', lastName: 'Ana' }]);
    return success(init?.method === 'GET' ? events : events[0]);
  });
  vi.stubGlobal('fetch', fetchMock);
  window.history.replaceState(null, '', '/agenda');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('new appointment', () => {
  it('opens on the tapped hour and saves it', async () => {
    const user = await show();
    await user.click(screen.getByRole('button', { name: 'Nueva cita, 10 de diciembre a las 16:00' }));
    const form = dialog('Nueva cita');
    expect(form.getByRole('button', { name: /^Día/ })).toHaveTextContent('10 de diciembre de 2026');
    expect(form.getByRole('button', { name: /^Hora/ })).toHaveTextContent('16:00');
    expect(form.getByRole('button', { name: /^Duración/ })).toHaveTextContent('60 minutos');
    await waitFor(() => expect(form.getByLabelText('Cuota (pesos)')).toHaveValue('700'));
    await waitFor(() => expect(form.getByRole('button', { name: /^Etiqueta/ })).toHaveTextContent('Seguimiento'));

    await pickPatient(user);
    await user.click(form.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent('POST')).toEqual([
      [
        '/calendar-events',
        { kind: 'appointment', patientId: 'p1', labelId: 'l2', startAt: '2026-12-10T16:00-06:00', endAt: '2026-12-10T17:00-06:00' },
      ],
    ]);
    expect(screen.getByText('Cita guardada.')).toBeInTheDocument();
    // The agenda loads again.
    await waitFor(() => expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/calendar-events?'))).toHaveLength(2));
  });

  it('sends the fee she typed, in cents', async () => {
    const user = await show();
    await user.click(screen.getByRole('button', { name: 'más cita' }));
    const fee = dialog('Nueva cita').getByLabelText('Cuota (pesos)');
    await waitFor(() => expect(fee).toHaveValue('700'));
    await user.clear(fee);
    await user.type(fee, '850.50');
    await choose(user, /^Duración/, '45 minutos');
    await pickPatient(user);
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(sent('POST')).toHaveLength(1));
    expect(sent('POST')[0]![1]).toMatchObject({ feeCents: 85050, startAt: '2026-12-08T10:00-06:00', endAt: '2026-12-08T10:45-06:00' });
  });

  it('says what is missing next to each field, without calling the API', async () => {
    const user = await show();
    await user.click(screen.getByRole('button', { name: 'más cita' }));
    const fee = dialog('Nueva cita').getByLabelText('Cuota (pesos)');
    await waitFor(() => expect(fee).toHaveValue('700'));
    await user.clear(fee);
    await user.type(fee, '700,50');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(screen.getByText('Elige un paciente de la lista.')).toBeInTheDocument();
    expect(screen.getByText('Escribe la cuota en pesos. Pon 0 si no cobras.')).toBeInTheDocument();
    expect(sent('POST')).toEqual([]);
  });

  it('keeps the form and shows what the API answered next to Guardar', async () => {
    answer = (method) => (method === 'POST' ? failure(400, 'No puedes agendar en una fecha que ya pasó.') : undefined);
    const user = await show();
    await user.click(screen.getByRole('button', { name: 'más cita' }));
    await pickPatient(user);
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('No puedes agendar en una fecha que ya pasó.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Nueva cita' })).toBeInTheDocument();
  });

  it('opens on a half hour too', async () => {
    const user = await show();
    await user.click(screen.getByRole('button', { name: 'Nueva cita, 10 de diciembre a las 16:30' }));
    expect(dialog('Nueva cita').getByRole('button', { name: /^Hora/ })).toHaveTextContent('16:30');
  });

  it('offers no new appointment on past days', async () => {
    await show();
    expect(screen.getByRole('button', { name: 'Nueva cita, 7 de diciembre a las 11:00' })).toBeDisabled();
  });
});

describe('tasks', () => {
  it('saves a new one for the whole day', async () => {
    const user = await show();
    await user.click(screen.getByRole('button', { name: 'más pendiente' }));
    const form = dialog('Nuevo pendiente');
    expect(form.getByRole('button', { name: /^Hora/ })).toHaveTextContent('Todo el día');
    await waitFor(() => expect(form.getByRole('button', { name: /^Etiqueta/ })).toHaveTextContent('Pendiente'));
    await user.click(form.getByRole('button', { name: 'Guardar' }));
    expect(form.getByText('Escribe qué hay que hacer.')).toBeInTheDocument();

    await user.type(form.getByLabelText('Qué hay que hacer'), 'Mandar dieta');
    await user.click(form.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent('POST')).toEqual([['/calendar-events', { kind: 'task', title: 'Mandar dieta', labelId: 'l3', date: '2026-12-08' }]]);
    expect(screen.getByText('Pendiente guardado.')).toBeInTheDocument();
  });

  it('marks one done from its detail, and takes it back', async () => {
    events = [event({})];
    const user = await show();
    answer = (method, url) =>
      method === 'POST' && url.endsWith('/status')
        ? success(event({ status: sent('POST').at(-1)![1].status }))
        : undefined;
    await user.click(await screen.findByRole('button', { name: /Pedir báscula/ }));
    const detail = dialog('Pedir báscula');
    expect(detail.getByText('Por hacer')).toBeInTheDocument();
    await user.click(detail.getByRole('button', { name: 'Marcar hecho' }));
    expect(await detail.findByText('Hecho')).toBeInTheDocument();
    await user.click(detail.getByRole('button', { name: 'Volver a por hacer' }));
    expect(await detail.findByText('Por hacer')).toBeInTheDocument();
    expect(sent('POST')).toEqual([
      ['/calendar-events/e1/status', { status: 'done' }],
      ['/calendar-events/e1/status', { status: 'open' }],
    ]);
  });

  it('edits one sending only what changed, and goes back to its detail', async () => {
    events = [event({ patientId: 'p1', patientName: 'Prueba Ana' })];
    const user = await show();
    answer = (method) => (method === 'PATCH' ? success(event({ title: 'Pedir cinta' })) : undefined);
    await user.click(await screen.findByRole('button', { name: /Pedir báscula/ }));
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    const form = dialog('Editar pendiente');
    // The patient cannot be changed once saved.
    expect(form.queryByRole('combobox')).not.toBeInTheDocument();
    expect(form.getByText('Prueba Ana')).toBeInTheDocument();
    await user.clear(form.getByLabelText('Qué hay que hacer'));
    await user.type(form.getByLabelText('Qué hay que hacer'), 'Pedir cinta');
    await user.click(form.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByRole('dialog', { name: 'Pedir cinta' })).toBeInTheDocument();
    expect(sent('PATCH')).toEqual([['/calendar-events/e1', { title: 'Pedir cinta' }]]);
  });
});
