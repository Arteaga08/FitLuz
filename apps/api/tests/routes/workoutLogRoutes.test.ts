import type { SetType } from '@app/shared';
import { Types } from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { APP_TIMEZONE } from '../../src/config/tracking';
import { AuditLog } from '../../src/models/AuditLog';
import { Patient } from '../../src/models/Patient';
import { Plan } from '../../src/models/Plan';
import { WorkoutLog } from '../../src/models/WorkoutLog';
import { createPlanCodec } from '../../src/services/planCodec';
import { todayInZone } from '../../src/utils/calendarDay';
import { createWorkoutLogCodec } from '../../src/services/workoutLogCodec';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { addCalendarDays } from '../../src/utils/zonedTime';
import { BASE, PORTAL, buildTestApp, enroll } from '../helpers/portalHttp';
import type { Context } from '../helpers/portalHttp';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('workout_log_routes_test');

const SQUAT = new Types.ObjectId().toString();
const PRESS = new Types.ObjectId().toString();
const TODAY = todayInZone(new Date(), APP_TIMEZONE);
const daysAgo = (days: number) => addCalendarDays(TODAY, -days);
const MARKER = 'rodilla-izquierda-molesta';

const exercise = (exerciseId: string, nameSnapshot: string) => ({
  exerciseId,
  nameSnapshot,
  categoryNameSnapshot: 'Pierna',
  equipmentNameSnapshot: 'Barra',
  measure: 'reps_weight' as const,
  series: Array.from({ length: 3 }, () => ({ type: 'working' as SetType, reps: '10', load: '', durationSeconds: null })),
  rest: 90,
  notes: '',
});

// Starts six days ago, so every day a patient may still correct belongs to week 1.
const seedPlan = async (ctx: Context, patientId: string, exercises = [exercise(SQUAT, 'Sentadilla'), exercise(PRESS, 'Press')]) => {
  const _id = new Types.ObjectId();
  const codec = createPlanCodec({ cipher: createFieldCipher(ctx.env.encryptionKey, 'clinical'), logger: { error: () => undefined } });
  const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
  const baseWeek = weekdays.map((weekday) => ({ weekday, title: 'Pierna A', exercises }));
  await Plan.create({
    _id,
    patientId,
    title: 'Plan',
    startDate: new Date(daysAgo(6)),
    endDate: new Date(addCalendarDays(TODAY, 20)),
    status: 'active',
    content: codec.encrypt(_id.toString(), { routine: { baseWeek, overrides: [] }, diet: { days: [], notes: '' } }),
  });
};

const patientWithPlan = async (ctx: Context, email = 'uno@example.com') => {
  const session = await enroll(ctx, { email });
  await seedPlan(ctx, session.patient.id);
  return session;
};

const body = (overrides: Record<string, unknown> = {}) => ({
  version: 0,
  sessionDay: TODAY,
  exercises: [{ exerciseId: SQUAT, note: MARKER, sets: [{ reps: 10, weightKg: 42.5, note: 'RPE >8' }, { reps: 8, weightKg: 45 }] }],
  ...overrides,
});

// The session travels in the query, not in the body; helpers take it from `sessionDay` (the plan day whose routine
// was done) and default to the day of the log itself.
const save = (ctx: Context, cookie: string, payload: object = body(), date = TODAY, session?: string) => {
  const { sessionDay, ...rest } = payload as { sessionDay?: string };
  return request(ctx.app)
    .put(`${PORTAL}/workout-logs/${date}`)
    .query({ session: session ?? sessionDay ?? date })
    .set('Cookie', cookie)
    .send(rest);
};
const read = (ctx: Context, cookie: string, date = TODAY, session = date) =>
  request(ctx.app).get(`${PORTAL}/workout-logs/${date}`).query({ session }).set('Cookie', cookie);
const ownerBase = (patientId: string) => `${BASE}/patients/${patientId}/workout-logs`;
const comment = (ctx: Context, patientId: string, logId: string, version: number, comments: object[]) =>
  request(ctx.app).put(`${ownerBase(patientId)}/${logId}/comments`).set('Cookie', ctx.owner).send({ version, comments });
const onSet = (text: string) => [{ exerciseIndex: 0, setIndex: 1, coachComment: text }];

type SavedSet = { id: string; reps?: number; weightKg?: number; note?: string; coachComment?: string };
type SavedExercise = { id: string; exerciseId: string; note?: string; coachComment?: string; sets: SavedSet[] };

// What a client sends to correct a log: the same entries and sets, each with its id.
const resend = ({ id, exerciseId, note, sets }: SavedExercise) => ({
  id,
  exerciseId,
  ...(note ? { note } : {}),
  sets: sets.map(({ coachComment: _hers, ...set }) => set),
});
const savedExercises = async (ctx: Context, cookie: string): Promise<SavedExercise[]> =>
  (await read(ctx, cookie)).body.data.log.exercises;

describe('the patient writes their log', () => {
  it('creates and corrects it, taking the names from the plan', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    expect((await read(ctx, access)).body.data).toEqual({ log: null });
    const created = await save(ctx, access);
    expect(created.status).toBe(200);
    expect(created.body.data).toMatchObject({ date: TODAY, version: 1, sessionTitle: 'Pierna A' });
    expect(created.body.data.exercises[0]).toMatchObject({ nameSnapshot: 'Sentadilla', note: MARKER });
    expect(created.body.data.exercises[0].sets[0]).toEqual({
      id: expect.any(String),
      type: 'working',
      extra: false,
      done: false,
      reps: 10,
      weightKg: 42.5,
      note: 'RPE >8',
    });
    const corrected = await save(ctx, access, body({ version: 1 }));
    expect(corrected.body.data.version).toBe(2);
    expect((await read(ctx, access)).body.data.log.version).toBe(2);
  });

  it('is encrypted at rest', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    await save(ctx, access);
    const stored = JSON.stringify(await WorkoutLog.find().select('+data').lean());
    for (const secret of [MARKER, 'Sentadilla', 'Pierna A', '42.5']) expect(stored).not.toContain(secret);
  });

  it('cannot write her comments nor rename an exercise', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    const exercises = [{ exerciseId: SQUAT, nameSnapshot: 'Otro', coachComment: 'falso', sets: [{ reps: 1, coachComment: 'falso' }] }];
    const res = await save(ctx, access, body({ exercises }));
    expect(res.status).toBe(200);
    expect(res.body.data.exercises[0].nameSnapshot).toBe('Sentadilla');
    expect(JSON.stringify(res.body.data)).not.toContain('falso');
  });

  it.each([
    ['older than 7 days', daysAgo(7), body()],
    ['in the future', addCalendarDays(TODAY, 1), body()],
    ['that does not exist', '2026-02-30', body()],
    ['with an exercise outside the session', TODAY, body({ exercises: [{ exerciseId: new Types.ObjectId().toString(), sets: [] }] })],
    ['with a session day outside the week', TODAY, body({ sessionDay: addCalendarDays(TODAY, 8) })],
    ['with impossible numbers', TODAY, body({ exercises: [{ exerciseId: SQUAT, sets: [{ reps: -1 }] }] })],
    ['with markup', TODAY, body({ exercises: [{ exerciseId: SQUAT, note: '<script>x</script>', sets: [] }] })],
  ])('rejects a log %s', async (_name, date, payload) => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    expect((await save(ctx, access, payload, date)).status).toBe(400);
    expect(await WorkoutLog.countDocuments()).toBe(0);
  });

  it('needs an active routine for a new log, but not to correct one', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    await save(ctx, access);
    await Plan.updateMany({ patientId: patient._id }, { $set: { status: 'archived' } });
    expect((await save(ctx, access, body({ version: 1 }))).status).toBe(200);
    expect((await save(ctx, access, body({ sessionDay: daysAgo(1) }), daysAgo(1))).status).toBe(400);
  });

  it('keeps what was logged when the plan changes', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    await save(ctx, access);
    await Plan.updateMany({ patientId: patient._id }, { $set: { status: 'archived' } });
    await seedPlan(ctx, patient.id, [exercise(PRESS, 'Press')]);
    const res = await save(ctx, access, body({ version: 1 }));
    expect(res.status).toBe(200);
    expect(res.body.data.exercises[0].nameSnapshot).toBe('Sentadilla');
  });

  it('shows the last 30 days only', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    await save(ctx, access);
    await WorkoutLog.updateOne({ patientId: patient._id }, { $set: { date: new Date(daysAgo(30)) } });
    await save(ctx, access);
    const list = await request(ctx.app).get(`${PORTAL}/workout-logs?from=${daysAgo(200)}`).set('Cookie', access);
    expect(list.body.data.map((log: { date: string }) => log.date)).toEqual([TODAY]);
    expect((await read(ctx, access, daysAgo(30))).status).toBe(400);
  });

  it('needs a patient session: hers is not enough', async () => {
    const ctx = await buildTestApp();
    expect((await read(ctx, ctx.owner)).status).toBe(401);
    expect((await save(ctx, '')).status).toBe(401);
  });
});

// A plan whose squat asks for a warm-up, two normal sets and a drop.
const MIXED = ['warmup', 'working', 'working', 'drop'] as const;
const mixedSquat = () => ({ ...exercise(SQUAT, 'Sentadilla'), series: MIXED.map((type) => ({ type, reps: '10', load: '', durationSeconds: null })) });
const patientWithMixedPlan = async (ctx: Context) => {
  const session = await enroll(ctx, { email: 'mixto@example.com' });
  await seedPlan(ctx, session.patient.id, [mixedSquat()]);
  return session;
};
const squatSets = (sets: object[], id?: string) => ({ exercises: [{ ...(id ? { id } : {}), exerciseId: SQUAT, sets }] });
const summaryOf = (res: { body: { data: { exercises: { sets: Record<string, unknown>[] }[] } } }) =>
  res.body.data.exercises[0]!.sets.map((set) => [set.type, set.extra]);

describe('type, extra, RER and the tick of a set', () => {
  it('gives each set the type of the plan, and marks the ones beyond it as extra', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithMixedPlan(ctx);
    const res = await save(ctx, access, body(squatSets([{ reps: 10 }, { reps: 10 }, { reps: 10 }, { reps: 10 }, { reps: 8 }, { reps: 6 }])));
    expect(res.status).toBe(200);
    expect(summaryOf(res)).toEqual([
      ['warmup', false],
      ['working', false],
      ['working', false],
      ['drop', false],
      ['working', true],
      ['working', true],
    ]);
  });

  it('ignores a type or an extra sent by the patient', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithMixedPlan(ctx);
    const res = await save(ctx, access, body(squatSets([{ reps: 10, type: 'drop', extra: true }])));
    expect(summaryOf(res)).toEqual([['warmup', false]]);
  });

  it('keeps the type of a set after the plan changes', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithMixedPlan(ctx);
    const first = await save(ctx, access, body(squatSets([{ reps: 10 }, { reps: 10 }, { reps: 10 }, { reps: 10 }, { reps: 5 }])));
    await Plan.updateMany({ patientId: patient._id }, { $set: { status: 'archived' } });
    await seedPlan(ctx, patient.id, [exercise(SQUAT, 'Sentadilla')]);
    const again = await save(ctx, access, body({ version: 1, exercises: first.body.data.exercises.map(resend) }));
    expect(again.status).toBe(200);
    expect(summaryOf(again)).toEqual(summaryOf(first));
  });

  it('takes the RER, which goes from 0 to 5, and its absence', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    const res = await save(ctx, access, body(squatSets([{ reps: 10, rir: 0 }, { reps: 9, rir: 5 }, { reps: 8 }])));
    const sets = res.body.data.exercises[0].sets;
    expect([sets[0].rir, sets[1].rir, 'rir' in sets[2]]).toEqual([0, 5, false]);
    const bad = await save(ctx, access, body({ version: 1, ...squatSets([{ reps: 8, rir: 6 }]) }));
    expect(bad.status).toBe(400);
    expect(bad.body.message).toContain('El RER va de 0 a 5.');
  });

  it('saves which sets are ticked, and never shows the time of a tick', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    const res = await save(ctx, access, body(squatSets([{ reps: 10, done: true }, { reps: 9 }])));
    const sets = res.body.data.exercises[0].sets;
    expect(sets.map((set: { done: boolean }) => set.done)).toEqual([true, false]);
    expect(JSON.stringify(res.body.data)).not.toContain('doneAt');
    expect(JSON.stringify((await read(ctx, access)).body.data)).not.toContain('doneAt');
  });

  it('reads a log saved before this change as working, not extra and done', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    const _id = new Types.ObjectId();
    const cipher = createFieldCipher(ctx.env.encryptionKey, 'clinical');
    const legacy = { sessionTitle: 'Pierna A', exercises: [{ id: 'a'.repeat(16), exerciseId: SQUAT, nameSnapshot: 'Sentadilla', sets: [{ id: 'b'.repeat(16), reps: 10, weightKg: 40 }] }] };
    await WorkoutLog.create({
      _id,
      patientId: patient._id,
      planId: new Types.ObjectId(),
      date: new Date(TODAY),
      sessionDay: new Date(TODAY),
      version: 1,
      data: cipher.encrypt(JSON.stringify(legacy), `workout_log:${_id.toString()}:data`),
    });
    const set = (await read(ctx, access)).body.data.log.exercises[0].sets[0];
    expect(set).toEqual({ id: 'b'.repeat(16), type: 'working', extra: false, done: true, reps: 10, weightKg: 40 });
  });
});

describe('isolation between patients', () => {
  it('each one reads and writes only their own, even on the same day', async () => {
    const ctx = await buildTestApp();
    const first = await patientWithPlan(ctx);
    const second = await patientWithPlan(ctx, 'dos@example.com');
    await save(ctx, first.access);
    expect((await read(ctx, second.access)).body.data).toEqual({ log: null });
    const list = await request(ctx.app).get(`${PORTAL}/workout-logs`).set('Cookie', second.access);
    expect(list.body.data).toEqual([]);
    // A patient id in the body is ignored: the owner of the log is the session.
    const res = await save(ctx, second.access, { ...body(), patientId: first.patient.id });
    expect(res.status).toBe(200);
    expect(await WorkoutLog.countDocuments({ patientId: first.patient._id })).toBe(1);
    expect(await WorkoutLog.countDocuments({ patientId: second.patient._id })).toBe(1);
    expect((await read(ctx, first.access)).body.data.log.version).toBe(1);
  });

  it('she cannot reach a log through another patient', async () => {
    const ctx = await buildTestApp();
    const first = await patientWithPlan(ctx);
    const second = await patientWithPlan(ctx, 'dos@example.com');
    const logId = (await save(ctx, first.access)).body.data.id;
    const wrong = await request(ctx.app).get(`${ownerBase(second.patient.id)}/${logId}`).set('Cookie', ctx.owner);
    expect(wrong.status).toBe(404);
    expect((await comment(ctx, second.patient.id, logId, 1, onSet('hola'))).status).toBe(404);
  });

  it('her routes need her session, not a patient one', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    const res = await request(ctx.app).get(ownerBase(patient.id)).set('Cookie', access);
    expect(res.status).toBe(401);
  });
});

const PUBLIC_KEYS = {
  log: ['date', 'exercises', 'finishedAt', 'id', 'sessionDay', 'sessionTitle', 'startedAt', 'summary', 'updatedAt', 'version', 'videos'],
  exercise: ['exerciseId', 'id', 'measure', 'nameSnapshot', 'sets'],
  set: ['done', 'extra', 'id', 'reps', 'type', 'weightKg'],
  summary: ['durationMinutes', 'exercises', 'previousVolumeKg', 'progressedCount', 'setCount', 'timeMinutes', 'volumeDiffKg', 'volumeKg'],
  exerciseProgress: ['entryId', 'result', 'sets'],
  setProgress: ['change', 'previous', 'setId'],
};
const keysOf = (value: object) => Object.keys(value).sort();
// A log of one squat exercise with the given sets, all ticked.
const lift = (...sets: [weightKg: number, reps: number][]) => squatSets(sets.map(([weightKg, reps]) => ({ weightKg, reps, done: true })));
const saveOn = (ctx: Context, cookie: string, date: string, payload: object) => save(ctx, cookie, { version: 0, sessionDay: date, ...payload }, date);
const ownerList = (ctx: Context, patientId: string, query = '') => request(ctx.app).get(`${ownerBase(patientId)}${query}`).set('Cookie', ctx.owner);

describe('progress and totals on every read', () => {
  it('stamps the first and the last tick when the log is saved on its own day, and shows the totals at once', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    const before = Date.now();
    const res = await saveOn(ctx, access, TODAY, lift([40, 10], [40, 8]));
    const after = Date.now();
    const { startedAt, finishedAt, summary } = res.body.data;
    expect(Date.parse(startedAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(finishedAt)).toBeLessThanOrEqual(after);
    expect(startedAt).toBe(finishedAt);
    expect(summary).toMatchObject({ setCount: 2, volumeKg: 720, previousVolumeKg: null, volumeDiffKg: null, durationMinutes: 0 });
  });

  it('keeps the first tick when the patient saves again, and moves the last one with a new tick', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    const first = await saveOn(ctx, access, TODAY, squatSets([{ reps: 10, weightKg: 40, done: true }, { reps: 8, weightKg: 40 }]));
    await new Promise((resolve) => setTimeout(resolve, 20));
    const sets = first.body.data.exercises[0].sets;
    const second = await save(ctx, access, {
      version: 1,
      sessionDay: TODAY,
      exercises: [{ ...resend(first.body.data.exercises[0]), sets: [sets[0], { ...sets[1], done: true }] }],
    });
    expect(second.body.data.startedAt).toBe(first.body.data.startedAt);
    expect(Date.parse(second.body.data.finishedAt)).toBeGreaterThan(Date.parse(second.body.data.startedAt));
    const undone = await save(ctx, access, { version: 2, sessionDay: TODAY, exercises: [{ ...resend(second.body.data.exercises[0]), sets: [sets[0], { ...sets[1], done: false }] }] });
    expect(undone.body.data.finishedAt).toBe(first.body.data.startedAt);
  });

  it('has no times when it is saved on a later day', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    const res = await saveOn(ctx, access, daysAgo(2), lift([40, 10]));
    expect(res.body.data).toMatchObject({ startedAt: null, finishedAt: null });
    expect(res.body.data.summary).toMatchObject({ setCount: 1, durationMinutes: null });
  });

  it('compares with the log before it and gives the result on the save itself', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    await saveOn(ctx, access, daysAgo(3), lift([40, 8], [40, 8]));
    const res = await saveOn(ctx, access, daysAgo(1), lift([42.5, 8], [40, 8], [30, 12], [20, 10]));
    const { summary } = res.body.data;
    expect(summary).toMatchObject({ setCount: 4, volumeKg: 1220, previousVolumeKg: 640, volumeDiffKg: 580, progressedCount: 1 });
    expect(summary.exercises[0].result).toBe('progressed');
    expect(summary.exercises[0].sets.map((set: { change: string | null }) => set.change)).toEqual(['up', 'same', null, 'extra']);
    expect(summary.exercises[0].sets[0].previous).toEqual({ weightKg: 40, reps: 8 });
  });

  it('answers the same on the day read, the list and her view of it', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    await saveOn(ctx, access, daysAgo(2), lift([40, 8]));
    const saved = await saveOn(ctx, access, daysAgo(1), lift([45, 8]));
    const summary = saved.body.data.summary;
    expect((await read(ctx, access, daysAgo(1))).body.data.log.summary).toEqual(summary);
    const list = await request(ctx.app).get(`${PORTAL}/workout-logs`).set('Cookie', access);
    expect(list.body.data[0].summary).toEqual(summary);
    const owner = await ownerList(ctx, patient.id);
    expect(owner.body.data[0].summary).toEqual(summary);
    const one = await request(ctx.app).get(`${ownerBase(patient.id)}/${saved.body.data.id}`).set('Cookie', ctx.owner);
    expect(one.body.data.summary).toEqual(summary);
    const commented = await comment(ctx, patient.id, saved.body.data.id, saved.body.data.version, onSet('Bien').slice(0, 1).map((c) => ({ ...c, setIndex: 0 })));
    expect(commented.body.data.summary).toEqual(summary);
  });

  it('compares each log in a list with the next older one, and the oldest with the one before the range', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    await saveOn(ctx, access, daysAgo(5), lift([40, 10]));
    await saveOn(ctx, access, daysAgo(4), lift([50, 10]));
    await saveOn(ctx, access, daysAgo(2), lift([45, 10]));
    const list = await ownerList(ctx, patient.id, `?from=${daysAgo(4)}&to=${TODAY}`);
    expect(list.body.data.map((log: { date: string }) => log.date)).toEqual([daysAgo(2), daysAgo(4)]);
    expect(list.body.data.map((log: { summary: { previousVolumeKg: number } }) => log.summary.previousVolumeKg)).toEqual([500, 400]);
    expect(list.body.data.map((log: { summary: { exercises: { result: string }[] } }) => log.summary.exercises[0]!.result)).toEqual(['regressed', 'progressed']);
  });

  it('does not stop a read when the log before it cannot be opened', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    const old = daysAgo(60);
    await WorkoutLog.collection.insertOne({ _id: new Types.ObjectId(), patientId: patient._id, planId: new Types.ObjectId(), date: new Date(old), sessionDay: new Date(old), version: 1, data: 'x' });
    // A corrupt older log must not stop her from reading today's.
    const res = await saveOn(ctx, access, daysAgo(1), lift([40, 8]));
    expect(res.status).toBe(200);
    expect(res.body.data.summary.previousVolumeKg).toBeNull();
  });

  it('reads a log saved before this change like a log of ticked working sets', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    const cipher = createFieldCipher(ctx.env.encryptionKey, 'clinical');
    const _id = new Types.ObjectId();
    const legacy = { sessionTitle: 'Pierna A', exercises: [{ id: 'a'.repeat(16), exerciseId: SQUAT, nameSnapshot: 'Sentadilla', sets: [{ id: 'b'.repeat(16), reps: 10, weightKg: 40 }] }] };
    await WorkoutLog.create({ _id, patientId: patient._id, planId: new Types.ObjectId(), date: new Date(daysAgo(3)), sessionDay: new Date(daysAgo(3)), version: 1, data: cipher.encrypt(JSON.stringify(legacy), `workout_log:${_id.toString()}:data`) });
    const res = await saveOn(ctx, access, daysAgo(1), lift([45, 10]));
    expect(res.body.data.summary).toMatchObject({ previousVolumeKg: 400, volumeDiffKg: 50 });
    expect(res.body.data.summary.exercises[0].result).toBe('progressed');
  });
});

describe('each exercise against the last time it was done', () => {
  // Another day's routine in between: nothing to do with the squat.
  const bench = (ctx: Context, patientId: string, date: string) => seedLog(ctx, patientId, date, 'e'.repeat(24), 60);
  const seedLog = async (ctx: Context, patientId: string, date: string, exerciseId: string, weightKg: number, done = true) => {
    const codec = createWorkoutLogCodec({ cipher: createFieldCipher(ctx.env.encryptionKey, 'clinical'), logger: { error: () => undefined } });
    const _id = new Types.ObjectId();
    const sets = [{ id: 'b'.repeat(16), type: 'working' as const, extra: false, done, reps: 10, weightKg }];
    const content = { sessionTitle: 'Otra', exercises: [{ id: 'a'.repeat(16), exerciseId, nameSnapshot: 'Ejercicio', measure: 'reps_weight' as const, sets }] };
    const day = new Date(date);
    await WorkoutLog.create({ _id, patientId, planId: new Types.ObjectId(), date: day, sessionDay: day, version: 1, data: codec.encrypt(_id.toString(), content) });
  };

  it('finds it behind the sessions of other routines, however the days were swapped', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    await seedLog(ctx, patient.id, daysAgo(45), SQUAT, 40);
    await bench(ctx, patient.id, daysAgo(9));
    await bench(ctx, patient.id, daysAgo(2));
    const res = await saveOn(ctx, access, daysAgo(1), lift([45, 10]));
    expect(res.body.data.summary).toMatchObject({ previousVolumeKg: 400, volumeDiffKg: 50, progressedCount: 1 });
    const list = await request(ctx.app).get(`${PORTAL}/workout-logs`).set('Cookie', access);
    expect(list.body.data[0].summary).toEqual(res.body.data.summary);
    expect((await ownerList(ctx, patient.id)).body.data[0].summary).toEqual(res.body.data.summary);
  });

  it('goes past an older log that cannot be opened', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    await seedLog(ctx, patient.id, daysAgo(10), SQUAT, 40);
    const day = new Date(daysAgo(5));
    await WorkoutLog.collection.insertOne({ patientId: patient._id, planId: new Types.ObjectId(), date: day, sessionDay: day, version: 1, data: 'x' });
    const res = await saveOn(ctx, access, daysAgo(1), lift([45, 10]));
    expect(res.body.data.summary).toMatchObject({ previousVolumeKg: 400, volumeDiffKg: 50 });
  });

  it('takes the entry that was done when the exercise was twice and the first one was left', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    const codec = createWorkoutLogCodec({ cipher: createFieldCipher(ctx.env.encryptionKey, 'clinical'), logger: { error: () => undefined } });
    const _id = new Types.ObjectId();
    const entry = (id: string, weightKg: number, done: boolean) => ({
      id: id.repeat(16),
      exerciseId: SQUAT,
      nameSnapshot: 'Sentadilla',
      measure: 'reps_weight' as const,
      sets: [{ id: `${id}0`.repeat(8), type: 'working' as const, extra: false, done, reps: 10, weightKg }],
    });
    const content = { sessionTitle: 'Doble', exercises: [entry('a', 90, false), entry('b', 40, true)] };
    const day = new Date(daysAgo(5));
    await WorkoutLog.create({ _id, patientId: patient._id, planId: new Types.ObjectId(), date: day, sessionDay: day, version: 1, data: codec.encrypt(_id.toString(), content) });
    const res = await saveOn(ctx, access, daysAgo(1), lift([45, 10]));
    expect(res.body.data.summary).toMatchObject({ previousVolumeKg: 400, volumeDiffKg: 50, progressedCount: 1 });
  });

  it('skips a day where the exercise was there but no set was done', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    await seedLog(ctx, patient.id, daysAgo(10), SQUAT, 40);
    await seedLog(ctx, patient.id, daysAgo(5), SQUAT, 90, false);
    const res = await saveOn(ctx, access, daysAgo(1), lift([45, 10]));
    expect(res.body.data.summary).toMatchObject({ previousVolumeKg: 400, volumeDiffKg: 50 });
  });
});

describe('what each route returns, and nothing more', () => {
  const expectExactShape = (log: Record<string, any>) => {
    expect(keysOf(log)).toEqual(PUBLIC_KEYS.log);
    expect(keysOf(log.exercises[0])).toEqual(PUBLIC_KEYS.exercise);
    expect(keysOf(log.exercises[0].sets[0])).toEqual(PUBLIC_KEYS.set);
    expect(keysOf(log.summary)).toEqual(PUBLIC_KEYS.summary);
    expect(keysOf(log.summary.exercises[0])).toEqual(PUBLIC_KEYS.exerciseProgress);
    expect(keysOf(log.summary.exercises[0].sets[0])).toEqual(PUBLIC_KEYS.setProgress);
    const text = JSON.stringify(log);
    for (const hidden of ['doneAt', 'patientId', 'planId', '"data"', '__v', 'createdAt']) expect(text).not.toContain(hidden);
  };

  it('/portal and /patients return the same exact keys, with no stored field', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    await saveOn(ctx, access, daysAgo(2), lift([40, 8]));
    const saved = await saveOn(ctx, access, TODAY, lift([45, 8]));
    expectExactShape(saved.body.data);
    expectExactShape((await read(ctx, access)).body.data.log);
    expectExactShape((await request(ctx.app).get(`${PORTAL}/workout-logs`).set('Cookie', access)).body.data[0]);
    expectExactShape((await ownerList(ctx, patient.id)).body.data[0]);
    expectExactShape((await request(ctx.app).get(`${ownerBase(patient.id)}/${saved.body.data.id}`).set('Cookie', ctx.owner)).body.data);
  });

  it('never takes the previous log from another patient, nor shows hers to them', async () => {
    const ctx = await buildTestApp();
    const one = await patientWithPlan(ctx, 'uno@example.com');
    const two = await patientWithPlan(ctx, 'dos@example.com');
    await saveOn(ctx, two.access, daysAgo(2), lift([200, 10]));
    const mine = await saveOn(ctx, one.access, daysAgo(1), lift([40, 8]));
    expect(mine.body.data.summary).toMatchObject({ previousVolumeKg: null, volumeDiffKg: null });
    expect(mine.body.data.summary.exercises[0]).toMatchObject({ result: null });
    expect(mine.body.data.summary.exercises[0].sets[0]).toEqual({ setId: expect.any(String), change: null, previous: null });
    const theirs = await request(ctx.app).get(`${PORTAL}/workout-logs`).set('Cookie', one.access);
    expect(JSON.stringify(theirs.body)).not.toContain('2000');
    const owner = await ownerList(ctx, one.patient.id);
    expect(JSON.stringify(owner.body)).not.toContain('2000');
  });
});

describe('version control', () => {
  it('refuses a save over an old version', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    await save(ctx, access);
    await save(ctx, access, body({ version: 1 }));
    const stale = await save(ctx, access, body({ version: 1 }));
    expect(stale.status).toBe(409);
    expect((await save(ctx, access, body({ version: 0 }))).status).toBe(409);
    expect((await read(ctx, access)).body.data.log.version).toBe(2);
  });

  it('lets only one of two simultaneous writes through', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    const created = await Promise.all([save(ctx, access), save(ctx, access)]);
    expect(created.map((res) => res.status).sort()).toEqual([200, 409]);
    const updated = await Promise.all([save(ctx, access, body({ version: 1 })), save(ctx, access, body({ version: 1 }))]);
    expect(updated.map((res) => res.status).sort()).toEqual([200, 409]);
  });

  it('refuses her comment over an old version, and the patient over hers', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    const logId = (await save(ctx, access)).body.data.id;
    await save(ctx, access, body({ version: 1 }));
    expect((await comment(ctx, patient.id, logId, 1, onSet('tarde'))).status).toBe(409);
    expect((await comment(ctx, patient.id, logId, 2, onSet('Buen peso'))).status).toBe(200);
    expect((await save(ctx, access, body({ version: 2 }))).status).toBe(409);
  });
});

describe('her comments', () => {
  const commented = async () => {
    const ctx = await buildTestApp();
    const session = await patientWithPlan(ctx);
    const logId = (await save(ctx, session.access)).body.data.id as string;
    const res = await comment(ctx, session.patient.id, logId, 1, [
      ...onSet('Sube 2.5 kg'),
      { exerciseIndex: 0, setIndex: null, coachComment: 'Cuida la rodilla' },
    ]);
    expect(res.status).toBe(200);
    return { ctx, logId, ...session };
  };

  it('reach the patient and survive their corrections', async () => {
    const { ctx, access } = await commented();
    const exercises = (await savedExercises(ctx, access)).map(resend);
    const corrected = await save(ctx, access, body({ version: 2, exercises }));
    expect(corrected.status).toBe(200);
    expect(corrected.body.data.exercises[0].coachComment).toBe('Cuida la rodilla');
    expect(corrected.body.data.exercises[0].sets[1].coachComment).toBe('Sube 2.5 kg');
  });

  it('cannot be erased by removing what she commented', async () => {
    const { ctx, access } = await commented();
    const fewer = body({ version: 2, exercises: [{ exerciseId: SQUAT, sets: [{ reps: 10 }] }] });
    expect((await save(ctx, access, fewer)).status).toBe(400);
    const other = body({ version: 2, exercises: [{ exerciseId: PRESS, sets: [{ reps: 10 }, { reps: 9 }] }] });
    expect((await save(ctx, access, other)).status).toBe(400);
  });

  it('follow their set when the patient reorders or adds sets', async () => {
    const { ctx, access } = await commented();
    const [squat] = (await savedExercises(ctx, access)).map(resend);
    const [first, second] = squat!.sets;
    const exercises = [{ ...squat, sets: [second, first, { reps: 6 }] }];
    const res = await save(ctx, access, body({ version: 2, exercises }));
    expect(res.status).toBe(200);
    expect(res.body.data.exercises[0].sets.map((set: SavedSet) => set.coachComment)).toEqual(['Sube 2.5 kg', undefined, undefined]);
  });

  it('cannot move to another set by dropping the commented one', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    const logId = (await save(ctx, access)).body.data.id;
    await comment(ctx, patient.id, logId, 1, [{ exerciseIndex: 0, setIndex: 0, coachComment: 'Mala técnica' }]);
    const [squat] = (await savedExercises(ctx, access)).map(resend);
    const exercises = [{ ...squat, sets: [squat!.sets[1]] }];
    expect((await save(ctx, access, body({ version: 2, exercises }))).status).toBe(400);
  });

  it('cannot move to the other entry of a repeated exercise', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    const twice = [{ exerciseId: SQUAT, sets: [{ reps: 1 }] }, { exerciseId: SQUAT, sets: [{ reps: 2 }] }];
    const logId = (await save(ctx, access, body({ exercises: twice }))).body.data.id;
    await comment(ctx, patient.id, logId, 1, [{ exerciseIndex: 0, setIndex: null, coachComment: 'La primera' }]);
    const [, second] = (await savedExercises(ctx, access)).map(resend);
    expect((await save(ctx, access, body({ version: 2, exercises: [second] }))).status).toBe(400);
  });

  it.each([
    ['an unknown set id', (squat: ReturnType<typeof resend>) => [{ ...squat, sets: [...squat.sets, { id: 'f'.repeat(16) }] }]],
    ['a repeated set id', (squat: ReturnType<typeof resend>) => [{ ...squat, sets: [...squat.sets, squat.sets[1]] }]],
    ['a repeated entry id', (squat: ReturnType<typeof resend>) => [squat, squat]],
    ['an entry id under another exercise', (squat: ReturnType<typeof resend>) => [{ ...squat, exerciseId: PRESS }]],
  ])('reject %s', async (_name, change) => {
    const { ctx, access } = await commented();
    const [squat] = (await savedExercises(ctx, access)).map(resend);
    expect((await save(ctx, access, body({ version: 2, exercises: change(squat!) }))).status).toBe(400);
  });

  it('are removed with an empty text, and audited without the text', async () => {
    const { ctx, patient, logId } = await commented();
    const res = await comment(ctx, patient.id, logId, 2, onSet(''));
    expect(res.body.data.exercises[0].sets[1]).not.toHaveProperty('coachComment');
    const entries = await AuditLog.find({ action: 'workout_log.commented' }).lean();
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ targetId: logId, after: { date: TODAY, count: 2 } });
    expect(JSON.stringify(entries)).not.toContain('rodilla');
  });

  it('must point to something that exists', async () => {
    const { ctx, patient, logId } = await commented();
    const res = await comment(ctx, patient.id, logId, 2, [{ exerciseIndex: 0, setIndex: 9, coachComment: 'x' }]);
    expect(res.status).toBe(400);
  });

  it('are listed with the logs of that patient', async () => {
    const { ctx, patient, logId } = await commented();
    const list = await request(ctx.app).get(ownerBase(patient.id)).set('Cookie', ctx.owner);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].id).toBe(logId);
    const wide = await request(ctx.app).get(`${ownerBase(patient.id)}?from=${daysAgo(200)}`).set('Cookie', ctx.owner);
    expect(wide.status).toBe(400);
  });
});

describe('body size', () => {
  const long = (length: number) => 'á'.repeat(length);

  it('takes the longest log and comments the validators allow', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    const sets = Array.from({ length: 20 }, () => ({ reps: 1000, weightKg: 999.99, note: long(500) }));
    const exercises = Array.from({ length: 30 }, () => ({ exerciseId: SQUAT, note: long(500), sets }));
    const saved = await save(ctx, access, body({ exercises }));
    expect(saved.status).toBe(200);
    const resent = (saved.body.data.exercises as SavedExercise[]).map(resend);
    expect((await save(ctx, access, body({ version: 1, exercises: resent }))).status).toBe(200);
    const comments = Array.from({ length: 100 }, (_, index) => ({ exerciseIndex: index % 30, setIndex: 0, coachComment: long(1000) }));
    expect((await comment(ctx, patient.id, saved.body.data.id, 2, comments)).status).toBe(200);
  });

  it('keeps the global limit everywhere else', async () => {
    const ctx = await buildTestApp();
    const res = await request(ctx.app).post(`${PORTAL}/login`).send({ pin: 'x'.repeat(20_000) });
    expect(res.status).toBe(413);
  });
});

describe('deleting the patient', () => {
  it('takes the logs with them and answers 404 afterwards', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await patientWithPlan(ctx);
    const logId = (await save(ctx, access)).body.data.id;
    await Patient.updateOne({ _id: patient._id }, { $set: { status: 'inactive' } });
    expect((await request(ctx.app).delete(`${BASE}/patients/${patient.id}`).set('Cookie', ctx.owner)).status).toBe(200);
    expect(await WorkoutLog.countDocuments()).toBe(0);
    for (const url of [ownerBase(patient.id), `${ownerBase(patient.id)}/${logId}`]) {
      expect((await request(ctx.app).get(url).set('Cookie', ctx.owner)).status).toBe(404);
    }
  });
});

describe('the log of a time exercise', () => {
  const PLANK = new Types.ObjectId().toString();
  const plank = { ...exercise(PLANK, 'Plancha'), series: [{ type: 'working' as SetType, reps: '', load: '', durationSeconds: 45 }] };
  const timeBody = (sets: object[]) => body({ exercises: [{ exerciseId: PLANK, sets }] });
  const withPlank = async (ctx: Context) => {
    const session = await enroll(ctx, { email: 'tiempo@example.com' });
    await seedPlan(ctx, session.patient.id, [{ ...plank, measure: 'time' }, exercise(SQUAT, 'Sentadilla')] as ReturnType<typeof exercise>[]);
    return session.access;
  };

  it('saves the duration and RER, and answers the measure of the exercise', async () => {
    const ctx = await buildTestApp();
    const access = await withPlank(ctx);
    const res = await save(ctx, access, timeBody([{ durationSeconds: 50, rir: 2, done: true }]));
    expect(res.status).toBe(200);
    expect(res.body.data.exercises[0]).toMatchObject({ measure: 'time', sets: [{ durationSeconds: 50, rir: 2, done: true }] });
    expect(res.body.data.summary).toMatchObject({ volumeKg: 0, timeMinutes: 0.8 });
  });

  it('refuses reps or weight in it, and a duration in a reps and weight exercise', async () => {
    const ctx = await buildTestApp();
    const access = await withPlank(ctx);
    expect((await save(ctx, access, timeBody([{ reps: 10 }]))).status).toBe(400);
    expect((await save(ctx, access, timeBody([{ weightKg: 5 }]))).status).toBe(400);
    const lift = body({ exercises: [{ exerciseId: SQUAT, sets: [{ durationSeconds: 30 }] }] });
    expect((await save(ctx, access, lift)).status).toBe(400);
  });

  it('refuses a duration beyond two hours or with decimals', async () => {
    const ctx = await buildTestApp();
    const access = await withPlank(ctx);
    expect((await save(ctx, access, timeBody([{ durationSeconds: 7201 }]))).status).toBe(400);
    expect((await save(ctx, access, timeBody([{ durationSeconds: 1.5 }]))).status).toBe(400);
  });
});

describe('several sessions on the same day', () => {
  const YESTERDAY = daysAgo(1);

  it('keeps each session as its own log, with its own version, and reads each one by its session', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    const first = await save(ctx, access, body(lift([40, 8])), TODAY, TODAY);
    const second = await save(ctx, access, body(lift([50, 5])), TODAY, YESTERDAY);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body.data.id).not.toBe(first.body.data.id);
    expect([first.body.data.version, second.body.data.version]).toEqual([1, 1]);
    expect((await read(ctx, access, TODAY, TODAY)).body.data.log.sessionDay).toBe(TODAY);
    expect((await read(ctx, access, TODAY, YESTERDAY)).body.data.log.sessionDay).toBe(YESTERDAY);
    expect(await WorkoutLog.countDocuments()).toBe(2);
  });

  it('corrects the log of the same session instead of creating another, and the other session keeps its version', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    await save(ctx, access, body(), TODAY, TODAY);
    await save(ctx, access, body(), TODAY, YESTERDAY);
    const corrected = await save(ctx, access, body({ version: 1 }), TODAY, TODAY);
    expect(corrected.body.data.version).toBe(2);
    expect((await read(ctx, access, TODAY, YESTERDAY)).body.data.log.version).toBe(1);
    // A stale version only fails for its own session.
    expect((await save(ctx, access, body({ version: 1 }), TODAY, TODAY)).status).toBe(409);
    expect((await save(ctx, access, body({ version: 1 }), TODAY, YESTERDAY)).status).toBe(200);
    expect(await WorkoutLog.countDocuments()).toBe(2);
  });

  it('asks for the session in the URL', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    const noSession = await request(ctx.app).get(`${PORTAL}/workout-logs/${TODAY}`).set('Cookie', access);
    expect(noSession.status).toBe(400);
    const badSession = await request(ctx.app).put(`${PORTAL}/workout-logs/${TODAY}`).query({ session: 'mañana' }).set('Cookie', access).send(body());
    expect(badSession.status).toBe(400);
  });

  it('lists both in the order they were started and compares the second with the first', async () => {
    const ctx = await buildTestApp();
    const { access } = await patientWithPlan(ctx);
    await save(ctx, access, body(lift([40, 8], [40, 8])), TODAY, YESTERDAY);
    await new Promise((resolve) => setTimeout(resolve, 20));
    const second = await save(ctx, access, body(lift([45, 8], [45, 8])), TODAY, TODAY);
    expect(second.body.data.summary.previousVolumeKg).toBe(640);
    const list = await request(ctx.app).get(`${PORTAL}/workout-logs`).query({ from: TODAY, to: TODAY }).set('Cookie', access);
    // Newest first.
    expect(list.body.data.map((log: { sessionDay: string }) => log.sessionDay)).toEqual([TODAY, YESTERDAY]);
  });
});
