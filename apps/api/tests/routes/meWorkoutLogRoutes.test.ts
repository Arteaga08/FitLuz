import { Types } from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { APP_TIMEZONE } from '../../src/config/tracking';
import { OwnerRoutine } from '../../src/models/OwnerRoutine';
import { OwnerWorkoutLog } from '../../src/models/OwnerWorkoutLog';
import { Patient } from '../../src/models/Patient';
import { Plan } from '../../src/models/Plan';
import { WorkoutLog } from '../../src/models/WorkoutLog';
import { createPlanCodec } from '../../src/services/planCodec';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { todayInZone } from '../../src/utils/calendarDay';
import { addCalendarDays } from '../../src/utils/zonedTime';
import { createTestUser } from '../helpers/authFixtures';
import { createTestExercise } from '../helpers/libraryFixtures';
import { accessCookie } from '../helpers/patientFixtures';
import { BASE, PORTAL, buildTestApp, enroll } from '../helpers/portalHttp';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('me_workout_log_routes_test');

const ME = `${BASE}/me`;
const TODAY = todayInZone(new Date(), APP_TIMEZONE);
const daysAgo = (days: number) => addCalendarDays(TODAY, -days);
const CHANGED = 'La libreta cambió mientras la editabas; recarga e intenta de nuevo.';

type App = Parameters<typeof request>[0];

const setup = async () => {
  const ctx = await buildTestApp();
  const other = accessCookie(ctx.env, await createTestUser({ email: 'otra@example.com' }));
  const press = await createTestExercise({ name: 'Press inclinado' });
  const row = await createTestExercise({ name: 'Remo' });
  const squat = await createTestExercise({ name: 'Sentadilla' });
  return { ctx, app: ctx.app as App, owner: ctx.owner, other, press, row, squat };
};
type Setup = Awaited<ReturnType<typeof setup>>;

const makeRoutine = async (
  { app }: Pick<Setup, 'app'>,
  cookie: string,
  name: string,
  exercises: { exerciseId: string; types: string[] }[],
  weekdays: string[] = [],
): Promise<string> => {
  const res = await request(app)
    .post(`${ME}/routines`)
    .set('Cookie', cookie)
    .send({ name, weekdays, exercises: exercises.map(({ exerciseId, types }) => ({ exerciseId, rest: 90, series: types.map((type) => ({ type, reps: '10', load: '' })) })) });
  expect(res.status).toBe(201);
  return res.body.data.id as string;
};

const put = (app: App, cookie: string, routineId: string, day: string, body: object) =>
  request(app).put(`${ME}/routines/${routineId}/workout-logs/${day}`).set('Cookie', cookie).send(body);
const getDay = (app: App, cookie: string, routineId: string, day: string) =>
  request(app).get(`${ME}/routines/${routineId}/workout-logs/${day}`).set('Cookie', cookie);
const list = (app: App, cookie: string, query = '') => request(app).get(`${ME}/workout-logs${query}`).set('Cookie', cookie);

const done = (reps: number, weightKg: number, extra: object = {}) => ({ reps, weightKg, done: true, ...extra });
const entry = (exerciseId: string, sets: object[], extra: object = {}) => ({ exerciseId, sets, ...extra });
const body = (exercises: object[], version = 0) => ({ version, exercises });

// Moves the creation time, which orders two logs of the same day.
const createdAt = (id: string, at: string) => OwnerWorkoutLog.collection.updateOne({ _id: new Types.ObjectId(id) }, { $set: { createdAt: new Date(at) } });

describe('PUT and GET /me/routines/:routineId/workout-logs/:date', () => {
  it('creates the log, and every save moves the version', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['warmup', 'working', 'working'] }]);
    const first = await put(app, owner, routine, TODAY, body([entry(press.id, [done(12, 20), done(10, 40), done(10, 40)])]));
    expect(first.status).toBe(200);
    expect(first.body.data).toMatchObject({ routineId: routine, date: TODAY, version: 1, sessionTitle: 'Empuje' });
    expect(first.body.data.exercises[0].nameSnapshot).toBe('Press inclinado');
    const second = await put(app, owner, routine, TODAY, body([entry(press.id, [done(12, 20)])], 1));
    expect(second.body.data.version).toBe(2);
    const read = await getDay(app, owner, routine, TODAY);
    expect(read.status).toBe(200);
    expect(read.body.data.log.version).toBe(2);
  });

  it('answers with no log for a day nothing was saved', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const res = await getDay(app, owner, routine, daysAgo(2));
    expect(res.status).toBe(200);
    expect(res.body.data.log).toBeNull();
  });

  it('refuses a save over an older version, a repeated first save, and a version it never had', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 40)])]));
    const repeated = await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 40)])], 0));
    expect(repeated.status).toBe(409);
    expect(repeated.body.message).toBe(CHANGED);
    expect((await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 40)])], 7))).status).toBe(409);
  });

  it('refuses a first save that loses the race against another one', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const results = await Promise.all([
      put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 40)])])),
      put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 50)])])),
    ]);
    expect(results.map((res) => res.status).sort()).toEqual([200, 409]);
    expect(await OwnerWorkoutLog.countDocuments()).toBe(1);
  });

  it('takes the type of each set from the routine, and makes a set beyond it extra with the type she picked', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['warmup', 'working', 'working'] }]);
    const res = await put(app, owner, routine, TODAY, body([entry(press.id, [done(12, 20), done(10, 40), done(10, 40), done(6, 30, { type: 'drop' }), done(5, 30)])]));
    const sets = res.body.data.exercises[0].sets as { type: string; extra: boolean }[];
    expect(sets.map((set) => [set.type, set.extra])).toEqual([
      ['warmup', false],
      ['working', false],
      ['working', false],
      ['drop', true],
      ['working', true],
    ]);
  });

  it('ignores the type, extra and the time she sends for a set', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const res = await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 40, { type: 'drop', extra: true, doneAt: '2020-01-01T00:00:00Z' })])]));
    expect(res.body.data.exercises[0].sets[0]).toMatchObject({ type: 'working', extra: false });
    expect(new Date(res.body.data.startedAt).getFullYear()).toBeGreaterThan(2024);
  });

  it('stamps the time of the tick on its own day only, and gives the duration from the first to the last', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working', 'working'] }]);
    const today = await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 40), done(10, 40)])]));
    expect(today.body.data.startedAt).not.toBeNull();
    expect(today.body.data.finishedAt).not.toBeNull();
    expect(today.body.data.summary.durationMinutes).toBe(0);
    const earlier = await put(app, owner, routine, daysAgo(2), body([entry(press.id, [done(10, 40)])]));
    expect(earlier.body.data.startedAt).toBeNull();
    expect(earlier.body.data.finishedAt).toBeNull();
    expect(earlier.body.data.summary.durationMinutes).toBeNull();
  });

  it('keeps the time of a tick that stays, and drops it when she un-ticks the set', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const first = await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 40)])]));
    const started = first.body.data.startedAt as string;
    const exerciseId = first.body.data.exercises[0].id as string;
    const setId = first.body.data.exercises[0].sets[0].id as string;
    const same = await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 45, { id: setId })], { id: exerciseId })], 1));
    expect(same.body.data.startedAt).toBe(started);
    const undone = await put(app, owner, routine, TODAY, body([entry(press.id, [{ id: setId, reps: 10, weightKg: 45, done: false }], { id: exerciseId })], 2));
    expect(undone.body.data.startedAt).toBeNull();
  });

  it('accepts the last 7 days and refuses a day further back and a day in the future', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const sent = body([entry(press.id, [done(10, 40)])]);
    expect((await put(app, owner, routine, daysAgo(6), sent)).status).toBe(200);
    const old = await put(app, owner, routine, daysAgo(7), sent);
    expect(old.status).toBe(400);
    expect(old.body.message).toBe('Solo puedes registrar o corregir los últimos 7 días.');
    expect((await put(app, owner, routine, addCalendarDays(TODAY, 1), sent)).status).toBe(400);
    expect((await put(app, owner, routine, '2026-02-30', sent)).status).toBe(400);
  });

  it('answers 404 to a routine that is not hers or does not exist', async () => {
    const { app, owner, other, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const sent = body([entry(press.id, [done(10, 40)])]);
    expect((await put(app, other, routine, TODAY, sent)).status).toBe(404);
    expect((await put(app, owner, new Types.ObjectId().toString(), TODAY, sent)).status).toBe(404);
    expect((await put(app, owner, 'nope', TODAY, sent)).status).toBe(404);
    expect(await OwnerWorkoutLog.countDocuments()).toBe(0);
  });

  it('keeps a log of a routine she deleted, and lets her correct it with the names it was saved with', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['warmup', 'working'] }]);
    const saved = await put(app, owner, routine, TODAY, body([entry(press.id, [done(12, 20), done(10, 40)])]));
    await request(app).delete(`${ME}/routines/${routine}`).set('Cookie', owner);
    const kept = await list(app, owner);
    expect(kept.body.data).toHaveLength(1);
    expect(kept.body.data[0].sessionTitle).toBe('Empuje');
    const exerciseId = saved.body.data.exercises[0].id as string;
    const sets = saved.body.data.exercises[0].sets as { id: string }[];
    const corrected = await put(app, owner, routine, TODAY, body([entry(press.id, [done(12, 20, { id: sets[0]!.id }), done(10, 45, { id: sets[1]!.id })], { id: exerciseId })], 1));
    expect(corrected.status).toBe(200);
    expect(corrected.body.data.sessionTitle).toBe('Empuje');
    expect(corrected.body.data.exercises[0].sets[1].weightKg).toBe(45);
    // A new day for a routine that is gone needs the routine.
    expect((await put(app, owner, routine, daysAgo(1), body([entry(press.id, [done(10, 40)])]))).status).toBe(404);
  });

  it('keeps the title a log was saved with when she renames the routine', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    await put(app, owner, routine, daysAgo(1), body([entry(press.id, [done(10, 40)])]));
    await request(app).patch(`${ME}/routines/${routine}`).set('Cookie', owner).send({ name: 'Empuje B' });
    expect((await list(app, owner)).body.data[0].sessionTitle).toBe('Empuje');
    expect((await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 40)])]))).body.data.sessionTitle).toBe('Empuje B');
  });

  it('keeps two routines of the same day as two separate logs', async () => {
    const { app, owner, press, row } = await setup();
    const leg = await makeRoutine({ app }, owner, 'Pierna', [{ exerciseId: press.id, types: ['working'] }], ['mon']);
    const arm = await makeRoutine({ app }, owner, 'Brazo', [{ exerciseId: row.id, types: ['working'] }], ['mon']);
    const one = await put(app, owner, leg, TODAY, body([entry(press.id, [done(10, 40)])]));
    const two = await put(app, owner, arm, TODAY, body([entry(row.id, [done(10, 30)])]));
    expect(one.body.data.id).not.toBe(two.body.data.id);
    expect(one.body.data.version).toBe(1);
    expect(two.body.data.version).toBe(1);
    expect((await list(app, owner)).body.data).toHaveLength(2);
    expect((await getDay(app, owner, leg, TODAY)).body.data.log.sessionTitle).toBe('Pierna');
    expect((await getDay(app, owner, arm, TODAY)).body.data.log.sessionTitle).toBe('Brazo');
  });

  it('accepts a full session, which is bigger than 10 kb', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const sets = Array.from({ length: 20 }, () => done(10, 40, { note: 'n'.repeat(400) }));
    const res = await put(app, owner, routine, TODAY, body(Array.from({ length: 30 }, () => entry(press.id, sets))));
    expect(res.status).toBe(200);
    expect(res.body.data.exercises).toHaveLength(30);
  });
});

describe('an exercise that is not in the routine', () => {
  it('is added for that session only: marked extra, named from the library, and the routine does not change', async () => {
    const { app, owner, press, row } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const res = await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 40)]), entry(row.id, [done(10, 30), done(8, 30, { type: 'drop' })])]));
    expect(res.status).toBe(200);
    const [first, extra] = res.body.data.exercises as { extra: boolean; nameSnapshot: string; sets: { type: string; extra: boolean }[] }[];
    expect(first!.extra).toBe(false);
    expect(extra).toMatchObject({ extra: true, nameSnapshot: 'Remo' });
    expect(extra!.sets.map((set) => [set.type, set.extra])).toEqual([
      ['working', false],
      ['drop', false],
    ]);
    const stored = (await request(app).get(`${ME}/routines/${routine}`).set('Cookie', owner)).body.data;
    expect(stored.exercises).toHaveLength(1);
  });

  it('takes a second time of a routine exercise, in the same session, as an extra one', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const res = await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 40)]), entry(press.id, [done(8, 40)])]));
    expect(res.status).toBe(200);
    expect(res.body.data.exercises.map((exercise: { extra: boolean; nameSnapshot: string }) => [exercise.extra, exercise.nameSnapshot])).toEqual([
      [false, 'Press inclinado'],
      [true, 'Press inclinado'],
    ]);
  });

  it('is refused in plain language when the library does not have it', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const res = await put(app, owner, routine, TODAY, body([entry(new Types.ObjectId().toString(), [done(10, 40)])]));
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Ese ejercicio ya no existe en tu biblioteca.');
  });

  it('counts for the sets and the volume of the day but not for the comparison', async () => {
    const { app, owner, press, row } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    await put(app, owner, routine, daysAgo(2), body([entry(press.id, [done(10, 40)]), entry(row.id, [done(10, 10)])]));
    const res = await put(app, owner, routine, daysAgo(1), body([entry(press.id, [done(10, 50)]), entry(row.id, [done(10, 20)])]));
    const { summary } = res.body.data;
    expect(summary.setCount).toBe(2);
    expect(summary.volumeKg).toBe(700);
    expect(summary.exercises.map((exercise: { result: string | null }) => exercise.result)).toEqual(['progressed', null]);
    expect(summary.previousVolumeKg).toBe(400);
    expect(summary.volumeDiffKg).toBe(100);
  });

  it('is nobody previous time: a later routine exercise does not compare with an extra one', async () => {
    const { app, owner, press, row } = await setup();
    const withPress = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const withRow = await makeRoutine({ app }, owner, 'Espalda', [{ exerciseId: row.id, types: ['working'] }]);
    await put(app, owner, withPress, daysAgo(3), body([entry(press.id, [done(10, 40)]), entry(row.id, [done(10, 10)])]));
    const res = await put(app, owner, withRow, daysAgo(1), body([entry(row.id, [done(10, 50)])]));
    expect(res.body.data.exercises[0].extra).toBe(false);
    expect(res.body.data.summary.exercises[0].result).toBeNull();
    expect(res.body.data.summary.previousVolumeKg).toBeNull();
  });
});

describe('progress against the last time she did the same exercise', () => {
  it('compares an exercise with the last time it was done, in another routine', async () => {
    const { app, owner, press, squat } = await setup();
    const leg = await makeRoutine({ app }, owner, 'Pierna', [{ exerciseId: press.id, types: ['working', 'working'] }, { exerciseId: squat.id, types: ['working'] }]);
    const push = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working', 'working'] }]);
    await put(app, owner, leg, daysAgo(4), body([entry(press.id, [done(10, 40), done(10, 40)]), entry(squat.id, [done(10, 80)])]));
    const res = await put(app, owner, push, daysAgo(2), body([entry(press.id, [done(10, 45), done(10, 40)])]));
    const progress = res.body.data.summary.exercises[0];
    expect(progress.result).toBe('progressed');
    expect(progress.sets.map((set: { change: string }) => set.change)).toEqual(['up', 'same']);
    expect(progress.sets[0].previous).toEqual({ reps: 10, weightKg: 40 });
    // Only the exercise that was compared: the squat of that day is not in the difference.
    expect(res.body.data.summary.previousVolumeKg).toBe(800);
    expect(res.body.data.summary.volumeDiffKg).toBe(50);
  });

  it('compares with the last time and not an older one, and skips a time with no set done', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    await put(app, owner, routine, daysAgo(5), body([entry(press.id, [done(10, 20)])]));
    await put(app, owner, routine, daysAgo(4), body([entry(press.id, [done(10, 40)])]));
    await put(app, owner, routine, daysAgo(3), body([entry(press.id, [{ reps: 10, weightKg: 99, done: false }])]));
    const res = await put(app, owner, routine, daysAgo(1), body([entry(press.id, [done(10, 45)])]));
    expect(res.body.data.summary.exercises[0].sets[0].previous).toEqual({ reps: 10, weightKg: 40 });
  });

  it('has no result the first time she does an exercise', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const res = await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 40)])]));
    expect(res.body.data.summary.exercises[0].result).toBeNull();
    expect(res.body.data.summary.previousVolumeKg).toBeNull();
    expect(res.body.data.summary.volumeDiffKg).toBeNull();
  });

  it('orders two logs of the same day by when they were created', async () => {
    const { app, owner, press } = await setup();
    const leg = await makeRoutine({ app }, owner, 'Pierna', [{ exerciseId: press.id, types: ['working'] }]);
    const arm = await makeRoutine({ app }, owner, 'Brazo', [{ exerciseId: press.id, types: ['working'] }]);
    const morning = await put(app, owner, leg, TODAY, body([entry(press.id, [done(10, 40)])]));
    const evening = await put(app, owner, arm, TODAY, body([entry(press.id, [done(10, 50)])]));
    await createdAt(morning.body.data.id, '2026-12-09T11:00:00.000Z');
    await createdAt(evening.body.data.id, '2026-12-09T17:00:00.000Z');
    const read = await list(app, owner, `?from=${TODAY}&to=${TODAY}`);
    const byTitle = Object.fromEntries(read.body.data.map((log: { sessionTitle: string; summary: { exercises: { result: string | null }[] } }) => [log.sessionTitle, log.summary.exercises[0]!.result]));
    expect(byTitle).toEqual({ Pierna: null, Brazo: 'progressed' });
    // Read on its own, the evening log has to find the morning one in the database.
    const alone = await request(app).get(`${ME}/workout-logs/${evening.body.data.id}`).set('Cookie', owner);
    expect(alone.body.data.summary.exercises[0].result).toBe('progressed');
    const first = await request(app).get(`${ME}/workout-logs/${morning.body.data.id}`).set('Cookie', owner);
    expect(first.body.data.summary.exercises[0].result).toBeNull();
  });

  it('pairs the second time of an exercise in a session with the second time of the last session', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [
      { exerciseId: press.id, types: ['working'] },
      { exerciseId: press.id, types: ['working'] },
    ]);
    await put(app, owner, routine, daysAgo(3), body([entry(press.id, [done(10, 40)]), entry(press.id, [done(10, 20)])]));
    const res = await put(app, owner, routine, daysAgo(1), body([entry(press.id, [done(10, 40)]), entry(press.id, [done(10, 25)])]));
    expect(res.body.data.summary.exercises.map((exercise: { result: string }) => exercise.result)).toEqual(['same', 'progressed']);
  });

  it('only costs the comparison when the last time cannot be opened', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const old = await put(app, owner, routine, daysAgo(3), body([entry(press.id, [done(10, 40)])]));
    await OwnerWorkoutLog.collection.updateOne({ _id: new Types.ObjectId(old.body.data.id) }, { $set: { data: 'v1:00:00:00' } });
    const res = await put(app, owner, routine, daysAgo(1), body([entry(press.id, [done(10, 45)])]));
    expect(res.status).toBe(200);
    expect(res.body.data.summary.exercises[0].result).toBeNull();
  });
});

describe('GET /me/workout-logs', () => {
  it('lists the last 30 days newest first, each log against its own previous time', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    await put(app, owner, routine, daysAgo(5), body([entry(press.id, [done(10, 40)])]));
    await put(app, owner, routine, daysAgo(3), body([entry(press.id, [done(10, 45)])]));
    await put(app, owner, routine, daysAgo(1), body([entry(press.id, [done(10, 35)])]));
    const res = await list(app, owner);
    expect(res.status).toBe(200);
    expect(res.body.data.map((log: { date: string }) => log.date)).toEqual([daysAgo(1), daysAgo(3), daysAgo(5)]);
    expect(res.body.data.map((log: { summary: { exercises: { result: string | null }[] } }) => log.summary.exercises[0]!.result)).toEqual(['regressed', 'progressed', null]);
  });

  it('compares the oldest log of the range with the one before the range', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const before = await put(app, owner, routine, daysAgo(2), body([entry(press.id, [done(10, 40)])]));
    const inside = await put(app, owner, routine, daysAgo(1), body([entry(press.id, [done(10, 45)])]));
    expect(before.status).toBe(200);
    expect(inside.status).toBe(200);
    const res = await list(app, owner, `?from=${daysAgo(1)}&to=${TODAY}`);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].summary.exercises[0].result).toBe('progressed');
  });

  it('accepts a range of 92 days and refuses a longer one, and a backwards one', async () => {
    const { app, owner } = await setup();
    expect((await list(app, owner, `?from=${addCalendarDays(TODAY, -91)}&to=${TODAY}`)).status).toBe(200);
    const long = await list(app, owner, `?from=${addCalendarDays(TODAY, -92)}&to=${TODAY}`);
    expect(long.status).toBe(400);
    expect(long.body.message).toBe('Revisa las fechas: el rango es de máximo 92 días.');
    expect((await list(app, owner, `?from=${TODAY}&to=${daysAgo(3)}`)).status).toBe(400);
    expect((await list(app, owner, '?from=mañana')).status).toBe(400);
  });

  it('is empty when nothing was saved', async () => {
    const { app, owner } = await setup();
    expect((await list(app, owner)).body.data).toEqual([]);
  });

  it('reads one log by its id', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const saved = await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 40)])]));
    const res = await request(app).get(`${ME}/workout-logs/${saved.body.data.id}`).set('Cookie', owner);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(saved.body.data.id);
    expect((await request(app).get(`${ME}/workout-logs/${new Types.ObjectId()}`).set('Cookie', owner)).status).toBe(404);
    expect((await request(app).get(`${ME}/workout-logs/nope`).set('Cookie', owner)).status).toBe(404);
  });
});

describe('who can reach her logs', () => {
  it('needs a session', async () => {
    const { app } = await setup();
    expect((await request(app).get(`${ME}/workout-logs`)).status).toBe(401);
    expect((await request(app).put(`${ME}/routines/${new Types.ObjectId()}/workout-logs/${TODAY}`).send({})).status).toBe(401);
  });

  it("does not let another user read, list or correct hers, and never compares with it", async () => {
    const { app, owner, other, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const saved = await put(app, owner, routine, daysAgo(2), body([entry(press.id, [done(10, 40)])]));
    expect((await request(app).get(`${ME}/workout-logs/${saved.body.data.id}`).set('Cookie', other)).status).toBe(404);
    expect((await list(app, other)).body.data).toEqual([]);
    expect((await getDay(app, other, routine, daysAgo(2))).body.data.log).toBeNull();
    expect((await put(app, other, routine, daysAgo(2), body([entry(press.id, [done(10, 99)])], 1))).status).toBe(404);
    // Her own routine with the same exercise: nothing of the first user is its previous time.
    const mine = await makeRoutine({ app }, other, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const res = await put(app, other, mine, daysAgo(1), body([entry(press.id, [done(10, 99)])]));
    expect(res.body.data.summary.exercises[0].result).toBeNull();
    expect(res.body.data.summary.previousVolumeKg).toBeNull();
    // And the first user still sees hers untouched.
    expect((await list(app, owner)).body.data).toHaveLength(1);
    expect((await getDay(app, owner, routine, daysAgo(2))).body.data.log.exercises[0].sets[0].weightKg).toBe(40);
  });

});

// A patient with an active plan whose every day has the given exercise, so their log and hers can share an exercise.
const patientWithExercise = async (setupResult: Setup, exerciseId: string) => {
  const { ctx } = setupResult;
  const session = await enroll(ctx);
  const _id = new Types.ObjectId();
  const codec = createPlanCodec({ cipher: createFieldCipher(ctx.env.encryptionKey, 'clinical'), logger: { error: () => undefined } });
  const exercise = {
    exerciseId,
    nameSnapshot: 'Press inclinado',
    categoryNameSnapshot: 'Pecho',
    equipmentNameSnapshot: 'Barra',
    measure: 'reps_weight' as const,
    series: [{ type: 'working' as const, reps: '10', load: '', durationSeconds: null }],
    rest: 90,
    notes: '',
  };
  const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
  await Plan.create({
    _id,
    patientId: session.patient.id,
    title: 'Plan',
    startDate: new Date(daysAgo(6)),
    endDate: new Date(addCalendarDays(TODAY, 20)),
    status: 'active',
    content: codec.encrypt(_id.toString(), {
      routine: { baseWeek: weekdays.map((weekday) => ({ weekday, title: 'Pecho', exercises: [exercise] })), overrides: [] },
      diet: { days: [], notes: '' },
    }),
  });
  return session;
};

const patientSave = (app: App, access: string, day: string, exerciseId: string, weightKg: number) =>
  request(app)
    .put(`${PORTAL}/workout-logs/${day}`)
    .query({ session: day })
    .set('Cookie', access)
    .send({ version: 0, exercises: [{ exerciseId, sets: [{ reps: 10, weightKg, done: true }] }] });

describe('her notebook never mixes with the patients', () => {
  it('is closed to a patient session, and the portal never shows it', async () => {
    const s = await setup();
    const { app, owner, press } = s;
    const routine = await makeRoutine({ app }, owner, 'Empuje secreto', [{ exerciseId: press.id, types: ['working'] }]);
    const mine = await put(app, owner, routine, daysAgo(2), body([entry(press.id, [done(10, 99)])]));
    const patient = await patientWithExercise(s, press.id);

    expect((await list(app, patient.access)).status).toBe(401);
    expect((await request(app).get(`${ME}/routines`).set('Cookie', patient.access)).status).toBe(401);
    expect((await request(app).get(`${ME}/workout-logs/${mine.body.data.id}`).set('Cookie', patient.access)).status).toBe(401);
    expect((await put(app, patient.access, routine, daysAgo(2), body([entry(press.id, [done(1, 1)])]))).status).toBe(401);

    const portalList = await request(app).get(`${PORTAL}/workout-logs`).set('Cookie', patient.access);
    expect(portalList.body.data).toEqual([]);
    const week = await request(app).get(`${PORTAL}/week`).set('Cookie', patient.access);
    expect(week.status).toBe(200);
    expect(JSON.stringify(week.body)).toContain('Pecho');
    expect(JSON.stringify(week.body)).not.toContain('Empuje secreto');
  });

  it("never takes her log as a patient's previous time, nor a patient's as hers", async () => {
    const s = await setup();
    const { app, owner, press } = s;
    const patient = await patientWithExercise(s, press.id);
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    await put(app, owner, routine, daysAgo(4), body([entry(press.id, [done(10, 99)])]));

    const theirs = await patientSave(app, patient.access, daysAgo(2), press.id, 20);
    expect(theirs.status).toBe(200);
    expect(theirs.body.data.summary.previousVolumeKg).toBeNull();
    expect(theirs.body.data.summary.exercises[0].result).toBeNull();

    const mine = await put(app, owner, routine, daysAgo(1), body([entry(press.id, [done(10, 100)])]));
    expect(mine.body.data.summary.exercises[0].sets[0].previous).toEqual({ reps: 10, weightKg: 99 });
  });

  it('is not reachable through /patients, and the patient lists only carry theirs', async () => {
    const s = await setup();
    const { app, owner, press } = s;
    const patient = await patientWithExercise(s, press.id);
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    const mine = await put(app, owner, routine, daysAgo(2), body([entry(press.id, [done(10, 99)])]));
    await patientSave(app, patient.access, daysAgo(1), press.id, 20);
    const userId = (await OwnerWorkoutLog.findById(mine.body.data.id).lean())!.userId.toString();

    for (const id of [userId, routine, mine.body.data.id]) {
      expect((await request(app).get(`${BASE}/patients/${id}/workout-logs`).set('Cookie', owner)).status).toBe(404);
    }
    const logs = await request(app).get(`${BASE}/patients/${patient.patient.id}/workout-logs`).set('Cookie', owner);
    expect(logs.body.data).toHaveLength(1);
    expect(logs.body.data[0].exercises[0].sets[0].weightKg).toBe(20);
    expect((await request(app).get(`${BASE}/patients/${patient.patient.id}/workout-logs/${mine.body.data.id}`).set('Cookie', owner)).status).toBe(404);
    expect(await WorkoutLog.countDocuments()).toBe(1);
  });

  it('is left alone when a patient is deleted', async () => {
    const s = await setup();
    const { app, owner, press } = s;
    const patient = await patientWithExercise(s, press.id);
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    await put(app, owner, routine, daysAgo(2), body([entry(press.id, [done(10, 99)])]));
    await patientSave(app, patient.access, daysAgo(1), press.id, 20);

    await Patient.updateOne({ _id: patient.patient._id }, { $set: { status: 'inactive' } });
    expect((await request(app).delete(`${BASE}/patients/${patient.patient.id}`).set('Cookie', owner)).status).toBe(200);
    expect(await WorkoutLog.countDocuments()).toBe(0);
    expect(await OwnerWorkoutLog.countDocuments()).toBe(1);
    expect(await OwnerRoutine.countDocuments()).toBe(1);
  });

  it('keeps what she did encrypted at rest', async () => {
    const { app, owner, press } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    await put(app, owner, routine, TODAY, body([entry(press.id, [done(10, 97, { note: 'hombro-izquierdo' })])]));
    const raw = JSON.stringify(await OwnerWorkoutLog.collection.find().toArray());
    expect(raw).not.toContain('hombro-izquierdo');
    expect(raw).not.toContain('Empuje');
    expect(raw).toContain('v1:');
  });
});

describe('what leaves /me, field by field', () => {
  it('sends exactly the fields of a log, of an exercise, of a set and of the summary', async () => {
    const { app, owner, press, row } = await setup();
    const routine = await makeRoutine({ app }, owner, 'Empuje', [{ exerciseId: press.id, types: ['working'] }]);
    await put(app, owner, routine, daysAgo(2), body([entry(press.id, [done(10, 40, { rir: 1 })])]));
    const saved = await put(
      app,
      owner,
      routine,
      TODAY,
      body([entry(press.id, [done(10, 45, { rir: 2, note: 'bien' })], { note: 'banco' }), entry(row.id, [done(10, 20)])]),
    );
    const responses = [
      saved.body.data,
      (await getDay(app, owner, routine, TODAY)).body.data.log,
      (await request(app).get(`${ME}/workout-logs/${saved.body.data.id}`).set('Cookie', owner)).body.data,
      (await list(app, owner)).body.data[0],
    ];
    for (const log of responses) {
      expect(Object.keys(log).sort()).toEqual([
        'date',
        'exercises',
        'finishedAt',
        'id',
        'routineId',
        'sessionTitle',
        'startedAt',
        'summary',
        'updatedAt',
        'version',
      ]);
      expect(Object.keys(log.exercises[0]).sort()).toEqual(['exerciseId', 'extra', 'id', 'measure', 'nameSnapshot', 'note', 'sets']);
      expect(Object.keys(log.exercises[1]).sort()).toEqual(['exerciseId', 'extra', 'id', 'measure', 'nameSnapshot', 'sets']);
      expect(Object.keys(log.exercises[0].sets[0]).sort()).toEqual(['done', 'extra', 'id', 'note', 'reps', 'rir', 'type', 'weightKg']);
      expect(Object.keys(log.summary).sort()).toEqual([
        'durationMinutes',
        'exercises',
        'previousVolumeKg',
        'progressedCount',
        'setCount',
        'timeMinutes',
        'volumeDiffKg',
        'volumeKg',
      ]);
      expect(Object.keys(log.summary.exercises[0]).sort()).toEqual(['entryId', 'result', 'sets']);
      expect(Object.keys(log.summary.exercises[0].sets[0]).sort()).toEqual(['change', 'previous', 'setId']);
      const text = JSON.stringify(log);
      for (const leaked of ['userId', 'exerciseIds', 'doneAt', 'coachComment', '"data"', '__v', 'createdAt']) {
        expect(text).not.toContain(leaked);
      }
    }
  });
});
