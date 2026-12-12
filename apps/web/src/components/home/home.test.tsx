import type { CalendarEventDto, OverviewDto } from '@app/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AgendaProvider } from '@/components/agenda/AgendaProvider';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { failure, success } from '@/test/apiResponses';
import { HomeView } from './HomeView';

vi.mock('next/navigation', async () => await import('@/test/navigation'));

const label = { id: 'l1', name: 'Seguimiento', color: '#16A34A', active: true, isCustom: false };

const event = (changes: Partial<CalendarEventDto>): CalendarEventDto => ({
  id: 'e1',
  kind: 'appointment',
  labelId: 'l1',
  patientId: 'p1',
  patientName: 'Prueba Ana',
  title: '',
  notes: '',
  startAt: '2026-12-08T15:00:00.000Z',
  endAt: '2026-12-08T16:00:00.000Z',
  allDay: false,
  date: '2026-12-08',
  status: 'confirmed',
  feeCents: 70000,
  paymentStatus: 'pending',
  paidAt: null,
  reminders: { dayBeforeSentAt: null, twoHoursSentAt: null, leadSentAt: null, taskStartSentAt: null },
  createdAt: '2026-12-01T00:00:00.000Z',
  ...changes,
});

const task = event({ id: 't1', kind: 'task', patientId: null, patientName: null, title: 'Pedir báscula', allDay: true, status: 'open', feeCents: null, paymentStatus: null });

let overview: OverviewDto;
const fetchMock = vi.fn();
const posted = () =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST').map(([url, init]) => [String(url), JSON.parse(String(init.body))]);
const panel = (name: string) => within(screen.getByRole('region', { name }));

const show = () =>
  render(
    <ToastProvider>
      <AgendaProvider>
        <HomeView />
      </AgendaProvider>
    </ToastProvider>,
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-08T17:00:00Z') });
  overview = {
    date: '2026-12-08',
    appointments: [event({})],
    tasks: [task],
    plansToRenew: [
      { planId: 'a', patientId: 'p2', patientName: 'Prueba Luis', title: 'Plan', endDate: '2026-12-12', isExpired: false },
      { planId: 'b', patientId: 'p3', patientName: 'Prueba Eva', title: 'Plan', endDate: '2026-12-05', isExpired: true },
    ],
    pendingCharges: {
      count: 1,
      totalCents: 70000,
      items: [
        { eventId: 'e9', patientId: 'p4', patientName: 'Prueba Mar', startAt: '2026-12-01T17:00:00.000Z', status: 'attended', feeCents: 70000, paymentStatus: 'pending', paidAt: null },
      ],
    },
  };
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url.includes('/calendar-labels')) return success([label]);
    if (url.includes('/overview')) return success(overview);
    const { status } = JSON.parse(String(init?.body)) as { status: string };
    if (url.endsWith('/payment')) return success(event({ status: 'attended', paymentStatus: 'paid' }));
    return success(url.includes('/t1/') ? { ...task, status } : event({ status: status as 'attended' }));
  });
  vi.stubGlobal('fetch', fetchMock);
  window.history.replaceState(null, '', '/inicio');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('home', () => {
  it('shows the day: appointments, tasks, plans and what is owed', async () => {
    show();
    expect(await screen.findByText('Prueba Ana')).toBeInTheDocument();
    expect(panel('Citas de hoy').getByText('09:00')).toBeInTheDocument();
    expect(panel('Citas de hoy').getByText('Confirmada')).toBeInTheDocument();
    expect(panel('Pendientes de hoy').getByRole('checkbox', { name: /Pedir báscula/ })).not.toBeChecked();
    expect(panel('Planes por renovar').getByText('En 4 días')).toBeInTheDocument();
    expect(panel('Planes por renovar').getByText('Vencido')).toBeInTheDocument();
    expect(panel('Sin pagar').getByText('Consulta del 1 de diciembre')).toBeInTheDocument();
  });

  it('says when there is nothing, and hides "Sin pagar"', async () => {
    overview = { date: '2026-12-08', appointments: [], tasks: [], plansToRenew: [], pendingCharges: { items: [], count: 0, totalCents: 0 } };
    show();
    expect(await screen.findByText('Hoy no tienes citas.')).toBeInTheDocument();
    expect(screen.getByText('No tienes pendientes para hoy.')).toBeInTheDocument();
    expect(screen.getByText('Ningún plan está por terminar.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Sin pagar' })).not.toBeInTheDocument();
  });

  it('asks about the payment before marking it attended, and reads the day again', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'Atendida' }));
    await user.click(screen.getByRole('button', { name: 'Sí, me pagó' }));
    await waitFor(() => expect(posted()).toHaveLength(2));
    expect(posted()).toEqual([
      ['/api/v1/calendar-events/e1/status', { status: 'attended' }],
      ['/api/v1/calendar-events/e1/payment', { status: 'paid' }],
    ]);
    await waitFor(() => expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/overview')).length).toBeGreaterThan(1));
  });

  it('marks a task done with its box', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('checkbox', { name: /Pedir báscula/ }));
    expect(posted()).toEqual([['/api/v1/calendar-events/t1/status', { status: 'done' }]]);
    expect(await screen.findByText('Pendiente hecho.')).toBeInTheDocument();
  });

  it('opens the record on the tab each line is about', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'Ver expediente' }));
    expect(window.location.search).toBe('?expediente=p1&pestana=seguimiento');
    await user.click(screen.getByRole('button', { name: /Prueba Luis/ }));
    expect(window.location.search).toBe('?expediente=p2&pestana=planes');
    await user.click(screen.getByRole('button', { name: /Prueba Mar/ }));
    expect(window.location.search).toBe('?expediente=p4&pestana=citas');
  });

  it('opens the appointment when its line is tapped', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: /09:00/ }));
    expect(await screen.findByRole('dialog', { name: 'Prueba Ana' })).toBeInTheDocument();
  });

  it('offers to try again when the day cannot load', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (url: string) => (url.includes('/calendar-labels') ? success([label]) : failure(500, 'boom')));
    show();
    const retry = await screen.findByRole('button', { name: 'Intentar de nuevo' });
    fetchMock.mockImplementation(async (url: string) => success(url.includes('/calendar-labels') ? [label] : overview));
    await user.click(retry);
    expect(await screen.findByText('Prueba Ana')).toBeInTheDocument();
  });
});
