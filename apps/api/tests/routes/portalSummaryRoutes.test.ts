import { Types } from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { PORTAL_SUMMARY_METRICS } from '../../src/config/portal';
import { APP_TIMEZONE } from '../../src/config/tracking';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { CalendarLabel } from '../../src/models/CalendarLabel';
import { OwnerRoutine } from '../../src/models/OwnerRoutine';
import { OwnerWorkoutLog } from '../../src/models/OwnerWorkoutLog';
import { Patient } from '../../src/models/Patient';
import { PatientAccess } from '../../src/models/PatientAccess';
import { WorkoutLog } from '../../src/models/WorkoutLog';
import { createOwnerWorkoutLogCodec } from '../../src/services/ownerWorkoutLogCodec';
import { createWorkoutLogCodec } from '../../src/services/workoutLogCodec';
import { todayInZone } from '../../src/utils/calendarDay';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { addCalendarDays } from '../../src/utils/zonedTime';
import { createTestPlan } from '../helpers/planFixtures';
import { DAY_MS } from '../helpers/portalFixtures';
import { BASE, PORTAL, buildTestApp, enroll } from '../helpers/portalHttp';
import type { Context } from '../helpers/portalHttp';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('portal_summary_routes_test');

const SQUAT = 'b'.repeat(24);
const PRESS = 'c'.repeat(24);
const today = () => todayInZone(new Date(), APP_TIMEZONE);
const daysAgo = (days: number) => addCalendarDays(today(), -days);
const keys = (value: object) => Object.keys(value).sort();
const silent = { error: () => undefined };

const content = (exerciseId: string, weightKg: number) => ({
  sessionTitle: 'Sesión',
  exercises: [
    {
      id: 'a'.repeat(16),
      exerciseId,
      nameSnapshot: 'Ejercicio',
      measure: 'reps_weight' as const,
      sets: [{ id: 'd'.repeat(16), type: 'working' as const, extra: false, done: true, reps: 10, weightKg }],
    },
  ],
});

const seedLog = async (ctx: Context, patientId: string, date: string, exerciseId: string, weightKg: number, sessionDate = date) => {
  const codec = createWorkoutLogCodec({ cipher: createFieldCipher(ctx.env.encryptionKey, 'clinical'), logger: silent });
  const _id = new Types.ObjectId();
  const day = new Date(date);
  const data = codec.encrypt(_id.toString(), content(exerciseId, weightKg));
  await WorkoutLog.create({ _id, patientId, planId: new Types.ObjectId(), date: day, sessionDay: new Date(sessionDate), version: 1, data });
};

const seedAppointment = async (patientId: string, inDays: number, status: string, labelName: string) => {
  const label = await CalendarLabel.findOneAndUpdate(
    { nameKey: labelName.toLowerCase() },
    { $setOnInsert: { name: labelName, nameKey: labelName.toLowerCase() } },
    { upsert: true, returnDocument: 'after' },
  );
  const startAt = new Date(Date.now() + inDays * DAY_MS);
  await CalendarEvent.create({
    kind: 'appointment',
    labelId: label!._id,
    patientId,
    content: 'v1:titulo-y-notas-privadas',
    startAt,
    endAt: new Date(startAt.getTime() + 3_600_000),
    status,
    feeCents: 98765,
    paymentStatus: 'pending',
  });
};

const seedMeasurement = async (ctx: Context, patientId: string, date: string, values: Record<string, unknown>) => {
  const res = await request(ctx.app).post(`${BASE}/patients/${patientId}/measurements`).set('Cookie', ctx.owner).send({ date, ...values });
  expect(res.status).toBe(201);
};

const summary = (ctx: Context, cookie: string, query = '') => request(ctx.app).get(`${PORTAL}/summary${query}`).set('Cookie', cookie);

const seedAna = async (ctx: Context) => {
  const ana = await enroll(ctx, { firstName: 'Ana', goal: 'Bajar grasa' });
  const id = ana.patient.id;
  await seedAppointment(id, -8, 'attended', 'Primera');
  await seedAppointment(id, 1, 'cancelled', 'Primera');
  await seedAppointment(id, 20, 'pending_confirmation', 'Seguimiento');
  await seedMeasurement(ctx, id, daysAgo(90), { weightKg: 74.2, waistCm: 83, notes: 'nota-de-medicion' });
  await seedMeasurement(ctx, id, daysAgo(60), { weightKg: 71 });
  await seedMeasurement(ctx, id, daysAgo(8), { weightKg: 68.4, waistCm: 76, notes: 'nota-de-medicion' });
  // Squat: last time up. Press, in between: same.
  await seedLog(ctx, id, daysAgo(12), SQUAT, 40);
  await seedLog(ctx, id, daysAgo(10), PRESS, 20);
  await seedLog(ctx, id, daysAgo(6), SQUAT, 45);
  await seedLog(ctx, id, daysAgo(4), PRESS, 20);
  return ana;
};

describe('GET /portal/summary', () => {
  it('gives name, goal, both appointments, the measures and the training of 30 days', async () => {
    const ctx = await buildTestApp();
    const ana = await seedAna(ctx);

    const res = await summary(ctx, ana.access);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    const { data } = res.body;
    expect(data).toMatchObject({
      firstName: 'Ana',
      goal: 'Bajar grasa',
      nextAppointment: { labelName: 'Seguimiento', status: 'pending_confirmation' },
      lastAppointment: { labelName: 'Primera', status: 'attended' },
      measurements: { firstDate: daysAgo(90), latestDate: daysAgo(8) },
      training: { from: daysAgo(29), to: today(), workouts: 4, exercisesProgressed: 1, exercisesCompared: 2, volumeKg: 1250 },
    });
    expect(data.measurements.metrics.weightKg).toEqual({ value: 68.4, change: -5.8 });
    expect(data.measurements.metrics.waistCm).toEqual({ value: 76, change: -7 });
    expect(data.measurements.metrics.hipCm).toBeNull();
  });

  it('has exact keys at every level and none of what is not for the patient', async () => {
    const ctx = await buildTestApp();
    const ana = await seedAna(ctx);
    await Patient.updateOne({ _id: ana.patient._id }, { $set: { notes: 'v1:nota-clinica', injuries: 'v1:lesion' } });

    const { data } = (await summary(ctx, ana.access)).body;

    expect(keys(data)).toEqual(['firstName', 'goal', 'lastAppointment', 'measurements', 'nextAppointment', 'training']);
    for (const appointment of [data.nextAppointment, data.lastAppointment]) {
      expect(keys(appointment)).toEqual(['allDay', 'endAt', 'labelName', 'startAt', 'status']);
    }
    expect(keys(data.measurements)).toEqual(['firstDate', 'latestDate', 'metrics']);
    expect(keys(data.measurements.metrics)).toEqual([...PORTAL_SUMMARY_METRICS].sort());
    expect(keys(data.measurements.metrics.weightKg)).toEqual(['change', 'value']);
    expect(keys(data.training)).toEqual(['exercisesCompared', 'exercisesProgressed', 'from', 'timeMinutes', 'to', 'volumeKg', 'workouts']);
    const text = JSON.stringify(data);
    const hidden = [
      'privadas', '98765', 'paymentStatus', 'feeCents', 'nota-de-medicion', 'nota-clinica', 'lesion', 'allergies',
      'conditions', 'injuries', ana.patient.lastName, ana.patient.phone,
    ];
    for (const secret of hidden) expect(text).not.toContain(secret);
  });

  it('is empty, not an error, for a patient with nothing yet', async () => {
    const ctx = await buildTestApp();
    const { access } = await enroll(ctx);
    const res = await summary(ctx, access);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      nextAppointment: null,
      lastAppointment: null,
      measurements: { firstDate: null, latestDate: null },
      training: { workouts: 0, exercisesProgressed: 0, exercisesCompared: 0, volumeKg: 0 },
    });
  });

  it('counts 30 days ending today, compares the oldest with what came before, and skips a log that cannot be read', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await enroll(ctx);
    await seedLog(ctx, patient.id, daysAgo(30), SQUAT, 40);
    await seedLog(ctx, patient.id, daysAgo(29), SQUAT, 45);
    const day = new Date(daysAgo(3));
    await WorkoutLog.collection.insertOne({ patientId: patient._id, planId: new Types.ObjectId(), date: day, sessionDay: day, version: 1, data: 'x' });

    const res = await summary(ctx, access);

    expect(res.status).toBe(200);
    expect(res.body.data.training).toMatchObject({ workouts: 1, exercisesProgressed: 1, exercisesCompared: 1, volumeKg: 450 });
  });

  it('counts two sessions of the same day as two workouts and compares the second with the first', async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await enroll(ctx);
    await seedLog(ctx, patient.id, daysAgo(2), SQUAT, 40, daysAgo(3));
    await new Promise((resolve) => setTimeout(resolve, 20));
    await seedLog(ctx, patient.id, daysAgo(2), SQUAT, 50, daysAgo(2));

    const res = await summary(ctx, access);

    expect(res.body.data.training).toMatchObject({ workouts: 2, exercisesProgressed: 1, exercisesCompared: 1 });
  });

  it('only ever shows the own data, whatever id is sent', async () => {
    const ctx = await buildTestApp();
    await seedAna(ctx);
    const eva = await enroll(ctx, { firstName: 'Eva', email: 'eva@example.com', goal: 'Ganar fuerza' });
    const anaId = (await Patient.findOne({ firstName: 'Ana' }))!.id;

    const { data } = (await summary(ctx, eva.access, `?patientId=${anaId}`)).body;

    expect(data).toMatchObject({
      firstName: 'Eva',
      goal: 'Ganar fuerza',
      nextAppointment: null,
      lastAppointment: null,
      measurements: { firstDate: null },
      training: { workouts: 0, volumeKg: 0 },
    });
  });

  it("takes nothing from the owner's notebook, not even for the same exercise", async () => {
    const ctx = await buildTestApp();
    const { access, patient } = await enroll(ctx);
    const userId = new Types.ObjectId();
    const routine = await OwnerRoutine.create({ userId, name: 'Rutina secreta', weekdays: [], exercises: [] });
    const codec = createOwnerWorkoutLogCodec({ cipher: createFieldCipher(ctx.env.encryptionKey, 'clinical'), logger: silent });
    const _id = new Types.ObjectId();
    const own = content(SQUAT, 200);
    const data = codec.encrypt(_id.toString(), { ...own, exercises: own.exercises.map((exercise) => ({ ...exercise, extra: false })) });
    await OwnerWorkoutLog.create({ _id, userId, routineId: routine._id, date: new Date(daysAgo(5)), version: 1, exerciseIds: [SQUAT], data });
    await seedLog(ctx, patient.id, daysAgo(2), SQUAT, 40);

    const res = await summary(ctx, access);

    expect(res.body.data.training).toMatchObject({ workouts: 1, exercisesCompared: 0, volumeKg: 400 });
    expect(JSON.stringify(res.body)).not.toContain('secreta');
  });
});

describe('the access rules are the same on the new routes', () => {
  const ROUTES = ['/week', '/plan', '/plan/pdf', '/summary'];

  const cases: Array<[string, (patientId: Types.ObjectId) => Promise<unknown>]> = [
    ['an inactive patient', (id) => Patient.updateOne({ _id: id }, { $set: { status: 'inactive' } })],
    ['a withdrawn consent', (id) => Patient.updateOne({ _id: id }, { $unset: { consent: 1 } })],
    ['an expired access', (id) => PatientAccess.updateOne({ patientId: id }, { $set: { issuedAt: new Date(Date.now() - 70 * DAY_MS) } })],
  ];

  it.each(cases)('%s gets 403 and the access closes, whichever route is knocked first', async (_name, spoil) => {
    const ctx = await buildTestApp();
    const messages = new Set<string>();
    for (const [index, route] of ROUTES.entries()) {
      const { access, patient } = await enroll(ctx, { email: `p${index}@example.com` });
      await createTestPlan(patient.id, { encryptionKey: ctx.env.encryptionKey, status: 'active' });
      await spoil(patient._id);
      const res = await request(ctx.app).get(`${PORTAL}${route}`).set('Cookie', access);
      expect(res.status).toBe(403);
      messages.add(res.body.message);
      expect((await PatientAccess.findOne({ patientId: patient._id }))!.status).toBe('ended');
    }
    expect(messages.size).toBe(1);
  });

  it('needs the patient session', async () => {
    const ctx = await buildTestApp();
    expect((await summary(ctx, '')).status).toBe(401);
    expect((await summary(ctx, ctx.owner)).status).toBe(401);
  });
});
