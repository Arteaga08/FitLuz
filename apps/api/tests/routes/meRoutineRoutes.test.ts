import { Types } from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { APP_TIMEZONE } from '../../src/config/tracking';
import { AuditLog } from '../../src/models/AuditLog';
import { OwnerRoutine } from '../../src/models/OwnerRoutine';
import { User } from '../../src/models/User';
import { todayInZone } from '../../src/utils/calendarDay';
import { TEST_EMAIL, createTestUser } from '../helpers/authFixtures';
import { createTestExercise } from '../helpers/libraryFixtures';
import { accessCookie } from '../helpers/patientFixtures';
import { BASE, buildTestApp, enroll } from '../helpers/portalHttp';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('me_routine_routes_test');

const ROUTINES = `${BASE}/me/routines`;
const FORGOTTEN = new Types.ObjectId().toString();

const setup = async () => {
  const ctx = await buildTestApp();
  const other = accessCookie(ctx.env, await createTestUser({ email: 'otra@example.com' }));
  const press = await createTestExercise({ name: 'Press inclinado' });
  return { ctx, other, press };
};

const input = (exerciseId: string, overrides: Record<string, unknown> = {}) => ({
  name: 'Empuje',
  weekdays: ['thu', 'mon'],
  exercises: [{ exerciseId, series: [{ type: 'warmup', reps: '12', load: '20' }, { type: 'working', reps: '8-10', load: '40' }], rest: 90, notes: 'Controlado' }],
  ...overrides,
});

const create = async (app: Parameters<typeof request>[0], cookie: string, body: object) =>
  request(app).post(ROUTINES).set('Cookie', cookie).send(body);

describe('POST /me/routines', () => {
  it('creates a routine, copies the names from the library and orders the days of the week', async () => {
    const { ctx, press } = await setup();
    const res = await create(ctx.app, ctx.owner, input(press.id));
    expect(res.status).toBe(201);
    const routine = res.body.data;
    expect(Object.keys(routine).sort()).toEqual(['exercises', 'id', 'name', 'updatedAt', 'weekdays']);
    expect(routine.name).toBe('Empuje');
    expect(routine.weekdays).toEqual(['mon', 'thu']);
    expect(Object.keys(routine.exercises[0]).sort()).toEqual([
      'categoryNameSnapshot',
      'equipmentNameSnapshot',
      'exerciseId',
      'measure',
      'nameSnapshot',
      'notes',
      'rest',
      'series',
    ]);
    expect(routine.exercises[0]).toMatchObject({
      exerciseId: press.id,
      nameSnapshot: 'Press inclinado',
      rest: 90,
      series: [{ type: 'warmup', reps: '12', load: '20' }, { type: 'working', reps: '8-10', load: '40' }],
    });
    expect(routine.exercises[0].categoryNameSnapshot).toMatch(/^Categoría/);
  });

  it('ignores names the client invents', async () => {
    const { ctx, press } = await setup();
    const body = input(press.id);
    Object.assign(body.exercises[0]!, { nameSnapshot: 'Inventado' });
    const res = await create(ctx.app, ctx.owner, body);
    expect(res.body.data.exercises[0].nameSnapshot).toBe('Press inclinado');
  });

  it('accepts a routine with no days and no exercises yet', async () => {
    const { ctx } = await setup();
    const res = await create(ctx.app, ctx.owner, { name: 'Brazo' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Brazo', weekdays: [], exercises: [] });
  });

  it('says so in plain language when an exercise is not in the library', async () => {
    const { ctx } = await setup();
    const res = await create(ctx.app, ctx.owner, input(FORGOTTEN));
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Algún ejercicio ya no existe.');
  });

  it('asks for a name', async () => {
    const { ctx, press } = await setup();
    const res = await create(ctx.app, ctx.owner, input(press.id, { name: '' }));
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Escribe el nombre de la rutina.');
  });

  it('accepts a full routine, which is bigger than 10 kb', async () => {
    const { ctx, press } = await setup();
    const series = Array.from({ length: 20 }, () => ({ type: 'working', reps: '8-12', load: 'banda roja' }));
    const exercises = Array.from({ length: 30 }, () => ({ exerciseId: press.id, series, rest: 60, notes: 'n'.repeat(200) }));
    const res = await create(ctx.app, ctx.owner, input(press.id, { exercises }));
    expect(res.status).toBe(201);
    expect(res.body.data.exercises).toHaveLength(30);
  });

  it('stops at 30 routines, and only counts her own', async () => {
    const { ctx, press } = await setup();
    const ownerId = (await User.findOne({ email: TEST_EMAIL }))!.id as string;
    const strangerId = new Types.ObjectId().toString();
    await OwnerRoutine.insertMany(Array.from({ length: 30 }, (_, index) => ({ userId: strangerId, name: `Ajena ${index}` })));
    expect((await create(ctx.app, ctx.owner, input(press.id))).status).toBe(201);
    await OwnerRoutine.insertMany(Array.from({ length: 29 }, (_, index) => ({ userId: ownerId, name: `Mía ${index}` })));
    const res = await create(ctx.app, ctx.owner, input(press.id));
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Llegaste al máximo de 30 rutinas. Borra una para agregar otra.');
  });

  it('records the creation without the name or the content', async () => {
    const { ctx, press } = await setup();
    const res = await create(ctx.app, ctx.owner, input(press.id, { name: 'Secreta-privada' }));
    const entry = await AuditLog.findOne({ action: 'owner_routine.created' }).lean();
    expect(entry?.targetId?.toString()).toBe(res.body.data.id);
    expect(JSON.stringify(entry)).not.toContain('Secreta-privada');
  });
});

describe('GET /me/routines', () => {
  it('lists her routines with today, and several can share a day', async () => {
    const { ctx, press } = await setup();
    await create(ctx.app, ctx.owner, input(press.id, { name: 'Pierna', weekdays: ['mon'] }));
    await create(ctx.app, ctx.owner, input(press.id, { name: 'Brazo', weekdays: ['mon', 'fri'] }));
    const res = await request(ctx.app).get(ROUTINES).set('Cookie', ctx.owner);
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.data).sort()).toEqual(['routines', 'today']);
    expect(res.body.data.today).toBe(todayInZone(new Date(), APP_TIMEZONE));
    expect(res.body.data.routines.map((routine: { name: string }) => routine.name)).toEqual(['Pierna', 'Brazo']);
    expect(res.body.data.routines.every((routine: { weekdays: string[] }) => routine.weekdays.includes('mon'))).toBe(true);
  });

  it('is empty at first', async () => {
    const { ctx } = await setup();
    const res = await request(ctx.app).get(ROUTINES).set('Cookie', ctx.owner);
    expect(res.body.data.routines).toEqual([]);
  });
});

describe('GET, PATCH and DELETE /me/routines/:routineId', () => {
  it('reads, edits and deletes her routine', async () => {
    const { ctx, press } = await setup();
    const id = (await create(ctx.app, ctx.owner, input(press.id))).body.data.id as string;
    const one = await request(ctx.app).get(`${ROUTINES}/${id}`).set('Cookie', ctx.owner);
    expect(one.status).toBe(200);
    expect(one.body.data.id).toBe(id);

    const renamed = await request(ctx.app).patch(`${ROUTINES}/${id}`).set('Cookie', ctx.owner).send({ name: 'Empuje B' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data.name).toBe('Empuje B');
    expect(renamed.body.data.exercises).toHaveLength(1);

    const days = await request(ctx.app).patch(`${ROUTINES}/${id}`).set('Cookie', ctx.owner).send({ weekdays: ['sun', 'wed'] });
    expect(days.body.data.weekdays).toEqual(['wed', 'sun']);

    const emptied = await request(ctx.app).patch(`${ROUTINES}/${id}`).set('Cookie', ctx.owner).send({ exercises: [] });
    expect(emptied.body.data.exercises).toEqual([]);

    const gone = await request(ctx.app).delete(`${ROUTINES}/${id}`).set('Cookie', ctx.owner);
    expect(gone.status).toBe(200);
    expect((await request(ctx.app).get(`${ROUTINES}/${id}`).set('Cookie', ctx.owner)).status).toBe(404);
  });

  it('rebuilds the names when the exercises change', async () => {
    const { ctx, press } = await setup();
    const row = await createTestExercise({ name: 'Remo con barra' });
    const id = (await create(ctx.app, ctx.owner, input(press.id))).body.data.id as string;
    const res = await request(ctx.app)
      .patch(`${ROUTINES}/${id}`)
      .set('Cookie', ctx.owner)
      .send({ exercises: [{ exerciseId: row.id, series: [{ type: 'working', reps: '10', load: '' }] }] });
    expect(res.body.data.exercises[0].nameSnapshot).toBe('Remo con barra');
  });

  it('refuses an empty change', async () => {
    const { ctx, press } = await setup();
    const id = (await create(ctx.app, ctx.owner, input(press.id))).body.data.id as string;
    const res = await request(ctx.app).patch(`${ROUTINES}/${id}`).set('Cookie', ctx.owner).send({});
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('No hay cambios que guardar.');
  });

  it('answers 404 to a malformed or unknown id', async () => {
    const { ctx } = await setup();
    expect((await request(ctx.app).get(`${ROUTINES}/nope`).set('Cookie', ctx.owner)).status).toBe(404);
    expect((await request(ctx.app).get(`${ROUTINES}/${FORGOTTEN}`).set('Cookie', ctx.owner)).status).toBe(404);
    expect((await request(ctx.app).delete(`${ROUTINES}/${FORGOTTEN}`).set('Cookie', ctx.owner)).status).toBe(404);
  });
});

describe('who can reach her routines', () => {
  it('needs a session', async () => {
    const { ctx } = await setup();
    expect((await request(ctx.app).get(ROUTINES)).status).toBe(401);
    expect((await request(ctx.app).post(ROUTINES).send({ name: 'x' })).status).toBe(401);
  });

  it('is closed to a patient session', async () => {
    const { ctx } = await setup();
    const patient = await enroll(ctx);
    const res = await request(ctx.app).get(ROUTINES).set('Cookie', patient.access);
    expect(res.status).toBe(401);
  });

  it("does not let another user read, edit or delete hers, and does not list them", async () => {
    const { ctx, other, press } = await setup();
    const id = (await create(ctx.app, ctx.owner, input(press.id))).body.data.id as string;
    expect((await request(ctx.app).get(`${ROUTINES}/${id}`).set('Cookie', other)).status).toBe(404);
    expect((await request(ctx.app).patch(`${ROUTINES}/${id}`).set('Cookie', other).send({ name: 'Mía' })).status).toBe(404);
    expect((await request(ctx.app).delete(`${ROUTINES}/${id}`).set('Cookie', other)).status).toBe(404);
    const list = await request(ctx.app).get(ROUTINES).set('Cookie', other);
    expect(list.body.data.routines).toEqual([]);
    // Hers is untouched.
    const mine = await request(ctx.app).get(`${ROUTINES}/${id}`).set('Cookie', ctx.owner);
    expect(mine.body.data.name).toBe('Empuje');
  });

  it('keeps her routines out of the patients and the portal', async () => {
    const { ctx, press } = await setup();
    const patient = await enroll(ctx);
    const id = (await create(ctx.app, ctx.owner, input(press.id))).body.data.id as string;
    const week = await request(ctx.app).get(`${BASE}/portal/week`).set('Cookie', patient.access);
    expect(JSON.stringify(week.body)).not.toContain('Empuje');
    expect((await request(ctx.app).get(`${BASE}/patients/${id}`).set('Cookie', ctx.owner)).status).toBe(404);
    expect(JSON.stringify((await request(ctx.app).get(`${BASE}/portal/me`).set('Cookie', patient.access)).body)).not.toContain('Empuje');
  });
});
