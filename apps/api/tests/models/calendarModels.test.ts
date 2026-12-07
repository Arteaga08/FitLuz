import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { CalendarLabel } from '../../src/models/CalendarLabel';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('calendar_models_test');

const buildEvent = (overrides: Record<string, unknown> = {}) => ({
  kind: 'appointment' as const,
  labelId: new Types.ObjectId(),
  patientId: new Types.ObjectId(),
  content: 'v1:aa:bb:cc',
  startAt: new Date('2026-12-10T16:00:00Z'),
  endAt: new Date('2026-12-10T17:00:00Z'),
  status: 'pending_confirmation',
  feeCents: 80000,
  paymentStatus: 'pending' as const,
  ...overrides,
});

describe('CalendarLabel model', () => {
  it('keeps one label per name, ignoring case and accents', async () => {
    await CalendarLabel.create({ name: 'Revisión', color: '#2563EB' });
    await expect(CalendarLabel.create({ name: 'REVISION', color: '#16A34A' })).rejects.toMatchObject({ code: 11000 });
  });

  it('rejects a color that is not a hex code', async () => {
    await expect(CalendarLabel.create({ name: 'Rojo', color: 'rojo' })).rejects.toThrow();
  });

  it('is active by default and allows many labels without a seed key', async () => {
    const first = await CalendarLabel.create({ name: 'Una', color: '#2563EB' });
    await CalendarLabel.create({ name: 'Otra', color: '#2563EB' });
    expect(first.active).toBe(true);
  });

  it('keeps seed keys unique', async () => {
    await CalendarLabel.create({ name: 'Una', color: '#2563EB', seedKey: 'follow_up' });
    await expect(CalendarLabel.create({ name: 'Otra', color: '#2563EB', seedKey: 'follow_up' })).rejects.toMatchObject({ code: 11000 });
  });
});

describe('CalendarEvent model', () => {
  it('applies the defaults of an appointment', async () => {
    const event = await CalendarEvent.create(buildEvent({ paymentStatus: undefined, feeCents: undefined }));
    expect(event.allDay).toBe(false);
    expect(event.paidAt).toBeNull();
    expect(event.toObject().reminder).toEqual({ dayBeforeSentAt: null, twoHoursSentAt: null, leadSentAt: null, taskStartSentAt: null });
  });

  it('only accepts an encrypted content payload', async () => {
    await expect(CalendarEvent.create(buildEvent({ content: '{"title":"x"}' }))).rejects.toThrow();
    await expect(CalendarEvent.create(buildEvent({ content: undefined }))).rejects.toThrow();
  });

  it('rejects a task status on an appointment and an appointment status on a task', async () => {
    await expect(CalendarEvent.create(buildEvent({ status: 'open' }))).rejects.toThrow();
    await expect(
      CalendarEvent.create(buildEvent({ kind: 'task', status: 'confirmed', endAt: null, feeCents: null, paymentStatus: null })),
    ).rejects.toThrow();
  });

  it('accepts a task without patient, end, fee or payment', async () => {
    const task = await CalendarEvent.create(
      buildEvent({ kind: 'task', patientId: null, status: 'open', endAt: null, allDay: true, feeCents: null, paymentStatus: null }),
    );
    expect(task.patientId).toBeNull();
    expect(task.feeCents).toBeNull();
  });

  it('rejects a fee that is a decimal, negative or too large', async () => {
    await expect(CalendarEvent.create(buildEvent({ feeCents: 80000.5 }))).rejects.toThrow();
    await expect(CalendarEvent.create(buildEvent({ feeCents: -1 }))).rejects.toThrow();
    await expect(CalendarEvent.create(buildEvent({ feeCents: 100_000_001 }))).rejects.toThrow();
    await expect(CalendarEvent.create(buildEvent({ feeCents: 0 }))).resolves.toBeDefined();
  });

  it('rejects an unknown kind or payment status', async () => {
    await expect(CalendarEvent.create(buildEvent({ kind: 'meeting' }))).rejects.toThrow();
    await expect(CalendarEvent.create(buildEvent({ paymentStatus: 'refunded' }))).rejects.toThrow();
  });

  it('creates the indexes of the design', async () => {
    const indexes = (await CalendarEvent.collection.indexes()).map((index) => index.key);
    expect(indexes).toContainEqual({ startAt: 1 });
    expect(indexes).toContainEqual({ patientId: 1, startAt: -1 });
    expect(indexes).toContainEqual({ kind: 1, paymentStatus: 1, status: 1, startAt: -1 });
  });
});
