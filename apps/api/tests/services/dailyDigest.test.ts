import { describe, expect, it } from 'vitest';
import { DigestRun } from '../../src/models/DigestRun';
import { Settings } from '../../src/models/Settings';
import { TelegramLink } from '../../src/models/TelegramLink';
import { createTestLabel } from '../helpers/calendarFixtures';
import { createReminderServicesForTest, createTestAppointmentAt, linkTestChat } from '../helpers/reminderFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestPatient } from '../helpers/trackingFixtures';

useTestDatabase('daily_digest_test');

// 7:00 in Mexico City on 2026-12-10.
const SEVEN = new Date('2026-12-10T13:00:00.000Z');
const EMPTY = 'Hoy no tienes citas ni pendientes.';

const setup = async (options: Parameters<typeof createReminderServicesForTest>[0] = {}) => {
  await linkTestChat();
  return createReminderServicesForTest(options);
};

describe('dailyDigest.runTick', () => {
  it('goes out at 7:00, not before nor an hour later, and once a day', async () => {
    const { dailyDigest, fake } = await setup();
    await dailyDigest.runTick(new Date('2026-12-10T12:59:00Z'));
    await dailyDigest.runTick(new Date('2026-12-10T14:00:00Z'));
    expect(fake.sent).toHaveLength(0);
    await dailyDigest.runTick(SEVEN);
    await dailyDigest.runTick(new Date('2026-12-10T13:01:00Z'));
    expect(fake.sent.map((sent) => sent.text)).toEqual([EMPTY]);
  });

  it('sends one when two ticks run at the same time', async () => {
    const { dailyDigest, fake } = await setup();
    await Promise.all([dailyDigest.runTick(SEVEN), dailyDigest.runTick(SEVEN)]);
    expect(fake.sent).toHaveLength(1);
  });

  it('retries after a failed send', async () => {
    const { dailyDigest, fake } = await setup({ results: [{ ok: false, reason: 'failed' }] });
    await dailyDigest.runTick(SEVEN);
    expect(await DigestRun.countDocuments()).toBe(0);
    await dailyDigest.runTick(new Date('2026-12-10T13:01:00Z'));
    expect(fake.sent).toHaveLength(2);
    expect(await DigestRun.countDocuments()).toBe(1);
  });

  it('unlinks when blocked and does nothing without a chat', async () => {
    const { dailyDigest, fake } = await setup({ results: [{ ok: false, reason: 'blocked' }] });
    await dailyDigest.runTick(SEVEN);
    expect(await TelegramLink.countDocuments()).toBe(0);
    await DigestRun.deleteMany({});
    await dailyDigest.runTick(SEVEN);
    expect(fake.sent).toHaveLength(1);
    expect(await DigestRun.countDocuments()).toBe(0);
  });

  it('lists the local day in order, without cancelled events, titles or notes', async () => {
    const { dailyDigest, fake } = await setup();
    const patient = await createTestPatient({ firstName: 'Ana', lastName: 'López' });
    const label = await createTestLabel({ name: 'Seguimiento' });
    const add = (iso: string, overrides: Record<string, unknown> = {}) =>
      createTestAppointmentAt(patient.id, new Date(iso), { labelId: label.id, title: 'SECRETO', notes: 'SECRETO', ...overrides });
    await add('2026-12-10T18:00:00Z');
    await add('2026-12-10T16:00:00Z', { status: 'confirmed' });
    await add('2026-12-10T17:00:00Z', { status: 'cancelled' });
    await add('2026-12-10T05:30:00Z'); // 23:30 the day before
    await add('2026-12-11T06:10:00Z'); // 00:10 the day after
    await dailyDigest.runTick(SEVEN);
    expect(fake.sent[0]?.text).toBe('Tu agenda de hoy:\n10:00 · Ana López · Seguimiento\n12:00 · Ana López · Seguimiento');
  });

  it('respects the hour chosen in Settings', async () => {
    const { dailyDigest, fake } = await setup();
    await Settings.create({ dailyDigestHour: 9 });
    await dailyDigest.runTick(SEVEN);
    expect(fake.sent).toHaveLength(0);
    await dailyDigest.runTick(new Date('2026-12-10T15:00:00Z'));
    expect(fake.sent).toHaveLength(1);
  });
});
