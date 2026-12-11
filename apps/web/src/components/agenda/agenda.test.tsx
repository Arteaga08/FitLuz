import type { CalendarEventDto } from '@app/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { failure, success } from '@/test/apiResponses';
import { AgendaView } from './AgendaView';

vi.mock('next/navigation', async () => await import('@/test/navigation'));
vi.mock('@/components/patients/PatientsProvider', () => ({ usePatientActions: () => ({ revision: 0 }) }));

const label = { id: 'l1', name: 'Seguimiento', color: '#16A34A', active: false, isCustom: false };

const event = (changes: Partial<CalendarEventDto>): CalendarEventDto => ({
  id: 'e1',
  kind: 'appointment',
  labelId: 'l1',
  patientId: 'p1',
  patientName: 'Prueba Ana',
  title: '',
  notes: '',
  startAt: '2026-12-08T17:30:00.000Z',
  endAt: '2026-12-08T18:30:00.000Z',
  allDay: false,
  date: '2026-12-08',
  status: 'pending_confirmation',
  feeCents: 70000,
  paymentStatus: 'pending',
  paidAt: null,
  reminders: { dayBeforeSentAt: null, twoHoursSentAt: null, leadSentAt: null, taskStartSentAt: null },
  createdAt: '2026-12-01T00:00:00.000Z',
  ...changes,
});

const task = event({
  id: 'e2',
  kind: 'task',
  patientId: null,
  patientName: null,
  title: 'Pedir báscula',
  allDay: true,
  startAt: '2026-12-08T06:00:00.000Z',
  status: 'done',
  feeCents: null,
  paymentStatus: null,
});

let events: CalendarEventDto[];
const fetchMock = vi.fn();
const asked = () => fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/calendar-events'));
const slot = (name: string) => within(document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-08T17:00:00Z') });
  events = [task, event({})];
  fetchMock.mockImplementation(async (url: string) => success(url.includes('/calendar-labels') ? [label] : events));
  vi.stubGlobal('fetch', fetchMock);
  window.history.replaceState(null, '', '/agenda');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('agenda', () => {
  it('opens on the week with each event in its hour, with patient, label and state', async () => {
    render(<AgendaView />);
    expect(await screen.findByText('Prueba Ana')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '7 al 13 de diciembre' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Mar 8 · Hoy' })).toBeInTheDocument();
    expect(slot('2026-12-08 11:00').getByText('11:30 · Seguimiento')).toBeInTheDocument();
    expect(slot('2026-12-08 11:00').getByText('Por confirmar')).toBeInTheDocument();
    expect(slot('2026-12-08 todo').getByText('Pedir báscula')).toHaveClass('line-through');
    expect(asked()).toEqual(['/api/v1/calendar-events?from=2026-12-07&to=2026-12-13']);
  });

  it('keeps view and day in the address, and moves with the arrows and Hoy', async () => {
    const user = userEvent.setup();
    render(<AgendaView />);
    await screen.findByText('Prueba Ana');
    await user.click(screen.getByRole('button', { name: 'Semana siguiente' }));
    expect(window.location.search).toBe('?dia=2026-12-15');
    expect(screen.getByRole('heading', { name: '14 al 20 de diciembre' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hoy' }));
    expect(window.location.search).toBe('');
  });

  it('opens the day when a day of the month is tapped', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/agenda?vista=mes');
    render(<AgendaView />);
    await user.click(await screen.findByRole('button', { name: 'Ver el 8 de diciembre, 2 eventos' }));
    expect(window.location.search).toBe('?vista=dia&dia=2026-12-08');
    expect(await screen.findByRole('heading', { name: 'Martes 8 de diciembre' })).toBeInTheDocument();
  });

  it('opens on the day and offers no week on a phone', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    window.history.replaceState(null, '', '/agenda?vista=semana');
    render(<AgendaView />);
    expect(await screen.findByRole('heading', { name: 'Martes 8 de diciembre' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Semana' })).not.toBeInTheDocument();
  });

  it('says when there is nothing, and keeps the grid', async () => {
    events = [];
    render(<AgendaView />);
    expect(await screen.findByText('Esta semana está libre.')).toBeInTheDocument();
    expect(screen.getByText('07:00')).toBeInTheDocument();
  });

  it('offers to try again when the agenda cannot load', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (url: string) =>
      url.includes('/calendar-labels') ? success([label]) : failure(500, 'boom'),
    );
    render(<AgendaView />);
    const retry = await screen.findByRole('button', { name: 'Intentar de nuevo' });
    fetchMock.mockImplementation(async (url: string) => success(url.includes('/calendar-labels') ? [label] : events));
    await user.click(retry);
    expect(await screen.findByText('Prueba Ana')).toBeInTheDocument();
  });
});
