import type { CalendarEventDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import {
  appointmentChanges,
  centsToPesos,
  newAppointmentBody,
  newTaskBody,
  pesosToCents,
  rescheduleBody,
  taskChanges,
  timeOptions,
} from './eventForm';

const appointment = { patientId: 'p1', labelId: 'l1', day: '2026-12-15', time: '16:30', minutes: 45, fee: '700' };
const task = { title: ' Pedir báscula ', patientId: null, labelId: 'l2', day: '2026-12-15', time: '' };

const stored = (changes: Partial<CalendarEventDto>): CalendarEventDto => ({
  id: 'e1',
  kind: 'task',
  labelId: 'l2',
  patientId: null,
  patientName: null,
  title: 'Pedir báscula',
  notes: '',
  startAt: '2026-12-15T06:00:00.000Z',
  endAt: null,
  allDay: true,
  date: '2026-12-15',
  status: 'open',
  feeCents: null,
  paymentStatus: null,
  paidAt: null,
  reminders: { dayBeforeSentAt: null, twoHoursSentAt: null, leadSentAt: null, taskStartSentAt: null },
  createdAt: '2026-12-01T00:00:00.000Z',
  ...changes,
});

describe('money typed in pesos', () => {
  it.each([
    ['700', 70000],
    ['700.5', 70050],
    ['$1,200.25', 120025],
    [' 0 ', 0],
    ['1000000', 100000000],
  ])('reads %s', (text, cents) => {
    expect(pesosToCents(text)).toBe(cents);
  });

  // "700,50" must never become 70,050 pesos.
  it.each(['', '700,50', '12,00', '-5', '1.234', 'gratis', '1000000.01'])('refuses "%s"', (text) => {
    expect(pesosToCents(text)).toBeNull();
  });

  it('writes cents back as pesos', () => {
    expect(centsToPesos(70000)).toBe('700');
    expect(centsToPesos(70050)).toBe('700.50');
  });
});

describe('the time list', () => {
  it('goes from 06:00 to 22:00 every quarter hour', () => {
    const options = timeOptions();
    expect(options).toHaveLength(65);
    expect([options[0], options[1], options.at(-1)]).toEqual(['06:00', '06:15', '22:00']);
  });

  it('keeps a time that is not in the list, in its place', () => {
    expect(timeOptions('05:00')[0]).toBe('05:00');
    expect(timeOptions('06:10').slice(0, 3)).toEqual(['06:00', '06:10', '06:15']);
  });
});

describe('new events', () => {
  it('builds an appointment that ends after its duration, in Mexico City', () => {
    expect(newAppointmentBody(appointment)).toEqual({
      kind: 'appointment',
      patientId: 'p1',
      labelId: 'l1',
      startAt: '2026-12-15T16:30-06:00',
      endAt: '2026-12-15T17:15-06:00',
      feeCents: 70000,
    });
  });

  it('ends on the next day when it runs past midnight', () => {
    expect(newAppointmentBody({ ...appointment, time: '23:30', minutes: 60 }).endAt).toBe('2026-12-16T00:30-06:00');
  });

  it('leaves the fee out when she did not touch it, so the API puts the usual one', () => {
    expect(newAppointmentBody({ ...appointment, fee: null })).not.toHaveProperty('feeCents');
  });

  it('sends a task without a time as a day, and with a time as an instant', () => {
    expect(newTaskBody(task)).toEqual({ kind: 'task', title: 'Pedir báscula', labelId: 'l2', date: '2026-12-15' });
    expect(newTaskBody({ ...task, time: '09:15', patientId: 'p1' })).toEqual({
      kind: 'task',
      title: 'Pedir báscula',
      labelId: 'l2',
      patientId: 'p1',
      startAt: '2026-12-15T09:15-06:00',
    });
  });
});

describe('edits', () => {
  const unchanged = { title: 'Pedir báscula', labelId: 'l2', day: '2026-12-15', time: '' };

  it('sends nothing when nothing changed', () => {
    expect(taskChanges(stored({}), unchanged)).toEqual({});
  });

  it('sends only what changed in a task', () => {
    expect(taskChanges(stored({}), { ...unchanged, title: 'Pedir cinta' })).toEqual({ title: 'Pedir cinta' });
    expect(taskChanges(stored({}), { ...unchanged, time: '10:00' })).toEqual({ startAt: '2026-12-15T10:00-06:00' });
  });

  it('turns a timed task into an all day one', () => {
    const timed = stored({ allDay: false, startAt: '2026-12-15T16:00:00.000Z' });
    expect(taskChanges(timed, { ...unchanged, time: '10:00' })).toEqual({});
    expect(taskChanges(timed, unchanged)).toEqual({ date: '2026-12-15' });
  });

  it('sends only label and fee for an appointment', () => {
    const visit = stored({ kind: 'appointment', labelId: 'l1', feeCents: 70000, paymentStatus: 'pending' });
    expect(appointmentChanges(visit, { labelId: 'l1', fee: '700' })).toEqual({});
    expect(appointmentChanges(visit, { labelId: 'l3', fee: '800' })).toEqual({ labelId: 'l3', feeCents: 80000 });
  });
});

describe('rescheduleBody', () => {
  it('keeps how long the appointment lasted', () => {
    const stored = { startAt: '2026-12-08T17:00:00.000Z', endAt: '2026-12-08T17:45:00.000Z' } as CalendarEventDto;
    expect(rescheduleBody(stored, '2026-12-11', '16:30')).toEqual({
      startAt: '2026-12-11T16:30-06:00',
      endAt: '2026-12-11T17:15-06:00',
    });
  });
});
