import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { TelegramLink } from '../../src/models/TelegramLink';
import { createCalendarEventCodec } from '../../src/services/calendarEventCodec';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { CALENDAR_ENCRYPTION_KEY, createTestLabel } from '../helpers/calendarFixtures';
import { createSilentLogger } from '../helpers/patientFixtures';
import { createReminderServicesForTest, createTestAppointmentAt, linkTestChat } from '../helpers/reminderFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestPatient } from '../helpers/trackingFixtures';

useTestDatabase('reminder_job_test');

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
// 10:00 in Mexico City.
const START = new Date('2026-12-10T16:00:00.000Z');
const before = (ms: number) => new Date(START.getTime() - ms);

const appointment = async (overrides: Parameters<typeof createTestAppointmentAt>[2] = {}) => {
  const patient = await createTestPatient({ firstName: 'Ana', lastName: 'López' });
  const label = await createTestLabel({ name: `Seguimiento ${new Types.ObjectId()}` });
  const doc = await createTestAppointmentAt(patient.id, START, { labelId: label.id, title: 'SECRETO', notes: 'SECRETO', ...overrides });
  return { patient, label, doc };
};

const task = async (fields: Record<string, unknown> = {}) => {
  const codec = createCalendarEventCodec({ cipher: createFieldCipher(CALENDAR_ENCRYPTION_KEY, 'clinical'), logger: createSilentLogger() });
  const _id = new Types.ObjectId();
  const label = await createTestLabel({ name: 'Pendiente' });
  return CalendarEvent.create({
    _id,
    kind: 'task',
    labelId: label._id,
    status: 'open',
    startAt: START,
    allDay: false,
    content: codec.encrypt(_id.toString(), { title: 'SECRETO', notes: 'SECRETO' }),
    ...fields,
  });
};

const setup = async (options: Parameters<typeof createReminderServicesForTest>[0] = {}) => {
  await linkTestChat();
  return createReminderServicesForTest(options);
};

describe('reminderJob.runTick', () => {
  it('sends the 24 h notice once, with a wa.me button', async () => {
    const { reminderJob, fake } = await setup();
    const { label, doc } = await appointment();
    expect(await reminderJob.runTick(before(24 * HOUR))).toEqual({ claimed: 1, sent: 1, released: 0, skipped: 0 });
    await reminderJob.runTick(before(24 * HOUR - MINUTE));
    expect(fake.sent).toHaveLength(1);
    expect(fake.sent[0]?.text).toContain(`10:00 · Ana López · ${label.name}`);
    expect(fake.sent[0]?.button?.text).toBe('Enviar recordatorio');
    expect(fake.sent[0]?.button?.url.startsWith('https://wa.me/525512345678?text=')).toBe(true);
    expect((await CalendarEvent.findById(doc.id))?.reminder?.dayBeforeSentAt).toEqual(before(24 * HOUR));
  });

  it('sends only one when two ticks run at the same time', async () => {
    const { reminderJob, fake } = await setup();
    await appointment();
    await Promise.all([reminderJob.runTick(before(24 * HOUR)), reminderJob.runTick(before(24 * HOUR))]);
    expect(fake.sent).toHaveLength(1);
  });

  it('sends each rule once over time; only the patient reminders carry a button', async () => {
    const { reminderJob, fake } = await setup();
    await appointment();
    for (const ms of [24 * HOUR, 2 * HOUR, 30 * MINUTE, 29 * MINUTE]) await reminderJob.runTick(before(ms));
    expect(fake.sent.map((sent) => Boolean(sent.button))).toEqual([true, true, false]);
  });

  it('skips a notice that is more than an hour late', async () => {
    const { reminderJob, fake } = await setup();
    await appointment();
    await reminderJob.runTick(before(23 * HOUR - MINUTE));
    await reminderJob.runTick(before(10 * HOUR));
    expect(fake.sent).toHaveLength(0);
  });

  it('retries a failed send within the tolerance and not after it', async () => {
    const failed = { ok: false, reason: 'failed' } as const;
    const { reminderJob, fake } = await setup({ results: [failed] });
    const { doc } = await appointment();
    expect(await reminderJob.runTick(before(24 * HOUR))).toEqual({ claimed: 1, sent: 0, released: 1, skipped: 0 });
    expect((await CalendarEvent.findById(doc.id))?.reminder?.dayBeforeSentAt).toBeNull();
    expect((await reminderJob.runTick(before(23 * HOUR + 30 * MINUTE))).sent).toBe(1);
    expect(fake.sent).toHaveLength(2);

    fake.results.push(failed);
    await reminderJob.runTick(before(2 * HOUR));
    await reminderJob.runTick(before(59 * MINUTE));
    expect(fake.sent).toHaveLength(3);
  });

  it('unlinks the chat when the bot is blocked and stops', async () => {
    const { reminderJob, fake } = await setup({ results: [{ ok: false, reason: 'blocked' }] });
    const { doc } = await appointment();
    await appointment();
    await reminderJob.runTick(before(24 * HOUR));
    await reminderJob.runTick(before(24 * HOUR - MINUTE));
    expect(fake.sent).toHaveLength(1);
    expect(await TelegramLink.countDocuments()).toBe(0);
    expect(doc).toBeDefined();
  });

  it('claims nothing without a linked chat, and sends it once she links within the window', async () => {
    const { reminderJob, fake } = createReminderServicesForTest();
    const { doc } = await appointment();
    expect(await reminderJob.runTick(before(24 * HOUR))).toEqual({ claimed: 0, sent: 0, released: 0, skipped: 0 });
    expect((await CalendarEvent.findById(doc.id))?.reminder?.dayBeforeSentAt).toBeNull();
    await linkTestChat();
    await reminderJob.runTick(before(23 * HOUR + 30 * MINUTE));
    expect(fake.sent).toHaveLength(1);
  });

  it.each(['cancelled', 'attended', 'no_show'] as const)('does not notify a %s appointment', async (status) => {
    const { reminderJob, fake } = await setup();
    await appointment({ status });
    await reminderJob.runTick(before(24 * HOUR));
    expect(fake.sent).toHaveLength(0);
  });

  it('notifies a timed task with only the hour and the label', async () => {
    const { reminderJob, fake } = await setup();
    await task();
    await reminderJob.runTick(before(MINUTE));
    expect(fake.sent).toHaveLength(0);
    await reminderJob.runTick(START);
    expect(fake.sent).toEqual([{ chatId: expect.any(String), text: 'Tienes un pendiente:\n10:00 · Pendiente' }]);
  });

  it.each([{ status: 'done' }, { allDay: true }])('does not notify a task with %o', async (fields) => {
    const { reminderJob, fake } = await setup();
    await task(fields);
    await reminderJob.runTick(START);
    expect(fake.sent).toHaveLength(0);
  });

  it('does not send for an appointment moved between the query and the claim', async () => {
    const { reminderJob, fake } = await setup();
    const { doc } = await appointment();
    const original = CalendarEvent.updateOne.bind(CalendarEvent);
    const claim = CalendarEvent.findOneAndUpdate.bind(CalendarEvent);
    CalendarEvent.findOneAndUpdate = ((...args: Parameters<typeof claim>) => {
      CalendarEvent.findOneAndUpdate = claim as typeof CalendarEvent.findOneAndUpdate;
      return original({ _id: doc._id }, { startAt: new Date('2026-12-20T16:00:00Z') }).then(() => claim(...args));
    }) as unknown as typeof CalendarEvent.findOneAndUpdate;
    expect(await reminderJob.runTick(before(24 * HOUR))).toEqual({ claimed: 0, sent: 0, released: 0, skipped: 1 });
    expect(fake.sent).toHaveLength(0);
  });

  it('skips an event whose patient no longer exists', async () => {
    const { reminderJob, fake } = await setup();
    const { patient, doc } = await appointment();
    await patient.deleteOne();
    expect(await reminderJob.runTick(before(24 * HOUR))).toEqual({ claimed: 0, sent: 0, released: 0, skipped: 1 });
    expect(fake.sent).toHaveLength(0);
    expect(doc).toBeDefined();
  });

  it('keeps notifying the rest when one event fails, and logs only the error name', async () => {
    const { reminderJob, fake, logger } = await setup();
    const spyLog = vi.spyOn(logger, 'error');
    await appointment();
    await appointment();
    const claim = vi.spyOn(CalendarEvent, 'findOneAndUpdate').mockImplementationOnce(() => {
      throw new TypeError('SECRETO');
    });
    expect((await reminderJob.runTick(before(24 * HOUR))).sent).toBe(1);
    claim.mockRestore();
    expect(fake.sent).toHaveLength(1);
    expect(spyLog).toHaveBeenCalledWith({ errorName: 'TypeError' }, 'Reminder failed');
    expect(JSON.stringify(spyLog.mock.calls)).not.toContain('SECRETO');
  });

  it('never puts the title or the notes in a message', async () => {
    const { reminderJob, fake } = await setup();
    await appointment();
    await task();
    for (const ms of [24 * HOUR, 2 * HOUR, 30 * MINUTE, 0]) await reminderJob.runTick(before(ms));
    expect(fake.sent).toHaveLength(4);
    expect(JSON.stringify(fake.sent)).not.toContain('SECRETO');
  });
});
