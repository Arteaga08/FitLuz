import type { CalendarEventDto, PatientDetail } from '@app/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AgendaProvider } from '@/components/agenda/AgendaProvider';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { failure, success } from '@/test/apiResponses';
import { PatientsProvider } from '../../PatientsProvider';

vi.mock('next/navigation', async () => {
  const { router, useSearchParams } = await import('@/test/navigation');
  return { usePathname: () => '/pacientes', useRouter: () => router, useSearchParams };
});

const ana = {
  id: 'a1',
  firstName: 'Ana',
  lastName: 'López',
  phone: '+525512345678',
  email: '',
  goal: '',
  status: 'active',
  tagIds: [],
  consentStatus: 'accepted',
  birthDate: '1994-03-14',
  sex: 'female',
  heightCm: 164,
  injuries: '',
  allergies: '',
  conditions: '',
  notes: '',
  consent: null,
  createdAt: '2026-11-01T00:00:00.000Z',
} as unknown as PatientDetail;

const visit = (changes: Partial<CalendarEventDto>): CalendarEventDto => ({
  id: 'e1',
  kind: 'appointment',
  labelId: 'l1',
  patientId: 'a1',
  patientName: 'Ana López',
  title: '',
  notes: '',
  startAt: '2026-12-01T15:00:00.000Z',
  endAt: '2026-12-01T16:00:00.000Z',
  allDay: false,
  date: '2026-12-01',
  status: 'attended',
  feeCents: 70000,
  paymentStatus: 'pending',
  paidAt: null,
  reminders: { dayBeforeSentAt: null, twoHoursSentAt: null, leadSentAt: null, taskStartSentAt: null },
  createdAt: '2026-11-01T00:00:00.000Z',
  ...changes,
});

const upcoming = visit({ id: 'e2', startAt: '2026-12-29T15:00:00.000Z', date: '2026-12-29', status: 'pending_confirmation' });

let events: CalendarEventDto[];
let patient: PatientDetail;
let pages: number;
let answer: (method: string, path: string) => Response | undefined;
const calls: { method: string; path: string; query: URLSearchParams; body: unknown }[] = [];

const owed = () =>
  events.filter((event) => event.status === 'attended' && event.paymentStatus === 'pending').length * 70000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
  events = [upcoming, visit({})];
  patient = ana;
  pages = 1;
  answer = () => undefined;
  calls.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, 'http://localhost');
      const path = url.pathname.replace('/api/v1', '');
      const method = init?.method ?? 'GET';
      calls.push({ method, path, query: url.searchParams, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      const own = answer(method, path);
      if (own) return own;
      if (path === '/patients/a1') return success(patient);
      if (path === '/patients/a1/balance') return success({ pendingCents: owed(), pendingCount: 1 });
      if (path === '/patients/a1/events') {
        const page = Number(url.searchParams.get('page'));
        const items = page === 1 ? events : [visit({ id: 'old', startAt: '2025-06-02T15:00:00.000Z', paymentStatus: 'paid' })];
        return new Response(
          JSON.stringify({ status: 'success', message: 'OK', data: items, meta: { total: 3, page, limit: 50, pages } }),
        );
      }
      if (path === '/calendar-labels') return success([{ id: 'l1', name: 'Seguimiento', color: '#16A34A', active: true, isCustom: false }]);
      if (path === '/settings') return success({ defaultFeeCents: 70000 });
      if (path === '/calendar-events/e1/payment') {
        events = [upcoming, visit({ paymentStatus: 'paid' })];
        return success(events[1]);
      }
      if (method === 'POST' && path === '/calendar-events') return success(upcoming);
      return failure(404, 'No encontramos eso.');
    }),
  );
  window.history.replaceState(null, '', '/pacientes?expediente=a1&pestana=citas');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const show = async () => {
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <AgendaProvider>
        <PatientsProvider>{null}</PatientsProvider>
      </AgendaProvider>
    </ToastProvider>,
  );
  await screen.findByRole('tab', { name: 'Citas y cobros', selected: true });
  return user;
};

const section = (name: string) => within(screen.getByRole('region', { name }));

describe('appointments and payments of a patient', () => {
  it('splits them in upcoming and past, with state, amount and payment', async () => {
    await show();
    await screen.findByRole('region', { name: 'Próximas' });
    const next = section('Próximas').getByRole('button', { name: /29 de diciembre, 09:00/ });
    expect(next).toHaveTextContent('Seguimiento');
    expect(next).toHaveTextContent('Por confirmar');
    expect(next).toHaveTextContent('$700');
    expect(next).not.toHaveTextContent('Pendiente');
    const past = section('Pasadas').getByRole('button', { name: /1 de diciembre, 09:00/ });
    expect(past).toHaveTextContent('Atendida');
    expect(past).toHaveTextContent('Pendiente');
    expect(await screen.findByText('Debe $700')).toBeInTheDocument();
  });

  it('marks one as paid, and "Debe" and the list follow', async () => {
    const user = await show();
    await screen.findByText('Debe $700');
    await user.click(await screen.findByRole('button', { name: 'Marcar pagada' }));
    await waitFor(() => expect(screen.queryByText('Debe $700')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Marcar pagada' })).not.toBeInTheDocument());
    expect(section('Pasadas').getByRole('button', { name: /1 de diciembre/ })).toHaveTextContent('Pagada');
    expect(calls.filter((call) => call.method === 'POST')).toMatchObject([
      { path: '/calendar-events/e1/payment', body: { status: 'paid' } },
    ]);
    expect(screen.getByText('Pago registrado.')).toBeInTheDocument();
  });

  it('says next to the button why it could not be marked', async () => {
    answer = (method) => (method === 'POST' ? failure(409, 'Esa cita ya cambió.') : undefined);
    const user = await show();
    await user.click(await screen.findByRole('button', { name: 'Marcar pagada' }));
    expect(await section('Pasadas').findByText('Esa cita ya cambió.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Marcar pagada' })).toBeEnabled();
  });

  it('does not stay locked when the list cannot be read again after paying', async () => {
    let paid = false;
    answer = (method, path) => {
      if (method === 'POST') paid = true;
      return paid && path === '/patients/a1/events' ? failure(500, 'x') : undefined;
    };
    const user = await show();
    await user.click(await screen.findByRole('button', { name: 'Marcar pagada' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Marcar pagada' })).not.toBeInTheDocument());
    expect(section('Pasadas').getByRole('button', { name: /1 de diciembre/ })).toHaveTextContent('Pagada');
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeEnabled();
  });

  it('reads the list again when the API says it had already changed', async () => {
    answer = (method) => (method === 'POST' ? failure(409, 'El cobro ya está en ese estado.') : undefined);
    const user = await show();
    await user.click(await screen.findByRole('button', { name: 'Marcar pagada' }));
    await waitFor(() => expect(calls.filter((call) => call.path === '/patients/a1/events')).toHaveLength(2));
  });

  it('lets "Ver más" be tried again, with the reason beside it', async () => {
    pages = 2;
    let fails = 1;
    answer = () => (calls.at(-1)!.query.get('page') === '2' && fails-- > 0 ? failure(400, 'No se pudo.') : undefined);
    const user = await show();
    await user.click(await screen.findByRole('button', { name: 'Ver más' }));
    expect(await screen.findByText('No se pudo.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver más' }));
    expect(await screen.findByRole('button', { name: /2 de junio de 2025/ })).toBeInTheDocument();
    expect(screen.queryByText('No se pudo.')).not.toBeInTheDocument();
  });

  it('opens the detail of the tapped one, and "Expediente" goes to Seguimiento without piling up history', async () => {
    const user = await show();
    await user.click(await screen.findByRole('button', { name: /29 de diciembre/ }));
    // The record is a dialog with the same name: the detail is the one on top of it.
    await waitFor(() => expect(screen.getAllByRole('dialog', { name: 'Ana López' })).toHaveLength(2));
    const detail = within((await screen.findByRole('button', { name: 'Reagendar' })).closest('dialog')!);
    const push = vi.spyOn(window.history, 'pushState');
    await user.click(detail.getByRole('button', { name: 'Expediente' }));
    expect(await screen.findByRole('tab', { name: 'Seguimiento', selected: true })).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    push.mockRestore();
  });

  it('starts a new appointment with the patient already chosen', async () => {
    const user = await show();
    await user.click(await screen.findByRole('button', { name: 'Nueva cita' }));
    const form = within(screen.getByRole('dialog', { name: 'Nueva cita' }));
    expect(await form.findByRole('combobox', { name: /^Paciente/ })).toHaveValue('Ana López');
    await waitFor(() => expect(form.getByRole('button', { name: /^Etiqueta/ })).toHaveTextContent('Seguimiento'));
    await user.click(form.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    expect(calls.find((call) => call.method === 'POST')!.body).toMatchObject({ patientId: 'a1' });
    // The tab loads again.
    await waitFor(() => expect(calls.filter((call) => call.path === '/patients/a1/events')).toHaveLength(2));
  });

  it('brings older ones with "Ver más", with their year', async () => {
    pages = 2;
    const user = await show();
    await user.click(await screen.findByRole('button', { name: 'Ver más' }));
    expect(await screen.findByRole('button', { name: /2 de junio de 2025/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver más' })).not.toBeInTheDocument();
  });

  it('invites to create the first one', async () => {
    events = [];
    await show();
    expect(await screen.findByText('Todavía no tiene citas.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear el primero' })).toBeInTheDocument();
  });

  it('offers no new appointment for an inactive patient', async () => {
    patient = { ...ana, status: 'inactive' };
    await show();
    await screen.findByRole('region', { name: 'Pasadas' });
    expect(screen.queryByRole('button', { name: 'Nueva cita' })).not.toBeInTheDocument();
  });
});
