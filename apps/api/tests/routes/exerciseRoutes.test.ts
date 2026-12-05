import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { Exercise } from '../../src/models/Exercise';
import { createTestUser } from '../helpers/authFixtures';
import { attachOptions, buildImage, buildLargeBuffer, createTestCategory, createTestEquipment, createTestExercise } from '../helpers/libraryFixtures';
import { accessCookie } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('exercise_routes_test');

const env = createTestEnv();
const BASE = '/api/v1/exercises';
const MISSING = '64b7f0c2a1b2c3d4e5f60718';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });
const signIn = async () => accessCookie(env, await createTestUser());

const newExerciseBody = async (name = 'Press de banca') => ({
  name,
  categoryId: (await createTestCategory({ name: `Cat ${name}` })).id,
  equipmentId: (await createTestEquipment({ name: `Eq ${name}` })).id,
});

describe('authentication and caching', () => {
  it.each([
    ['get', ''],
    ['post', ''],
    ['get', `/${MISSING}`],
    ['patch', `/${MISSING}`],
    ['put', `/${MISSING}/image`],
    ['delete', `/${MISSING}/image`],
  ] as const)('%s %s requires a session', async (method, suffix) => {
    const res = await request(app)[method](`${BASE}${suffix}`).send({});
    expect(res.status).toBe(401);
  });

  it('sends no-store on every answer', async () => {
    const cookie = await signIn();
    const list = await request(app).get(BASE).set('Cookie', cookie);
    const invalid = await request(app).post(BASE).set('Cookie', cookie).send({});
    const upload = await request(app).put(`${BASE}/${MISSING}/image`).set('Cookie', cookie).attach('image', buildImage('png'), attachOptions('png'));
    for (const res of [list, invalid, upload]) expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('POST, GET and PATCH /exercises', () => {
  it('creates with 201 and returns category and equipment names', async () => {
    const cookie = await signIn();
    const body = await newExerciseBody();
    const res = await request(app).post(BASE).set('Cookie', cookie).send(body);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      message: 'Ejercicio guardado.',
      data: { name: 'Press de banca', categoryName: 'Cat Press de banca', equipmentName: 'Eq Press de banca', imageUrl: null, isCustom: true, active: true },
    });
    const detail = await request(app).get(`${BASE}/${res.body.data.id}`).set('Cookie', cookie);
    expect(detail.status).toBe(200);
    expect(detail.body.data.id).toBe(res.body.data.id);
  });

  it('rejects a repeated name with 409 and bad input with 400 in plain language', async () => {
    const cookie = await signIn();
    const body = await newExerciseBody();
    await request(app).post(BASE).set('Cookie', cookie).send(body);
    const dup = await request(app).post(BASE).set('Cookie', cookie).send({ ...body, name: 'PRESS DE BANCA' });
    expect(dup.status).toBe(409);
    expect(dup.body.message).toBe('Ya tienes un ejercicio con ese nombre.');
    const invalid = await request(app).post(BASE).set('Cookie', cookie).send({ name: 'X' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.message).toBe('Elige una categoría. Elige el equipo.');
  });

  it('refuses to create an exercise in an archived category or equipment', async () => {
    const cookie = await signIn();
    const body = await newExerciseBody();
    await request(app).patch(`/api/v1/exercise-categories/${body.categoryId}`).set('Cookie', cookie).send({ active: false });
    const inCategory = await request(app).post(BASE).set('Cookie', cookie).send(body);
    expect(inCategory.status).toBe(400);
    expect(inCategory.body.message).toBe('Esa categoría está archivada.');
    const other = await newExerciseBody('Remo');
    await request(app).patch(`/api/v1/exercise-equipment/${other.equipmentId}`).set('Cookie', cookie).send({ active: false });
    const inEquipment = await request(app).post(BASE).set('Cookie', cookie).send(other);
    expect(inEquipment.status).toBe(400);
    expect(inEquipment.body.message).toBe('Ese equipo está archivado.');
  });

  it('answers 404 for a malformed or unknown id', async () => {
    const cookie = await signIn();
    for (const id of ['abc', MISSING]) {
      expect((await request(app).get(`${BASE}/${id}`).set('Cookie', cookie)).status).toBe(404);
      expect((await request(app).patch(`${BASE}/${id}`).set('Cookie', cookie).send({ name: 'X' })).status).toBe(404);
    }
  });

  it('edits, archives and records only field names in the audit trail', async () => {
    const cookie = await signIn();
    const created = await request(app).post(BASE).set('Cookie', cookie).send(await newExerciseBody('Nombre secreto'));
    const id = created.body.data.id as string;
    const edited = await request(app).patch(`${BASE}/${id}`).set('Cookie', cookie).send({ name: 'Otro secreto' });
    expect(edited.body.data.name).toBe('Otro secreto');
    await request(app).patch(`${BASE}/${id}`).set('Cookie', cookie).send({ active: false });
    const empty = await request(app).patch(`${BASE}/${id}`).set('Cookie', cookie).send({});
    expect(empty.body.message).toBe('No hay cambios que guardar.');
    const entries = await AuditLog.find({ action: /^exercise\./ }).sort({ createdAt: 1, _id: 1 });
    expect(entries.map((entry) => entry.action)).toEqual(['exercise.created', 'exercise.updated', 'exercise.updated']);
    expect(JSON.stringify(entries)).not.toContain('secreto');
  });
});

describe('GET /exercises', () => {
  it('filters, searches and hides archived unless asked', async () => {
    const cookie = await signIn();
    const press = await createTestExercise({ name: 'Press (banca)' });
    await createTestExercise({ name: 'Sentadilla' });
    const archived = await createTestExercise({ name: 'Remo' });
    await request(app).patch(`${BASE}/${archived.id}`).set('Cookie', cookie).send({ active: false });
    const names = (res: request.Response) => res.body.data.map((exercise: { name: string }) => exercise.name);
    expect(names(await request(app).get(BASE).set('Cookie', cookie))).toEqual(['Press (banca)', 'Sentadilla']);
    expect(names(await request(app).get(`${BASE}?includeArchived=true`).set('Cookie', cookie))).toHaveLength(3);
    expect(names(await request(app).get(`${BASE}?search=${encodeURIComponent('press (b')}`).set('Cookie', cookie))).toEqual(['Press (banca)']);
    expect(names(await request(app).get(`${BASE}?categoryId=${press.categoryId}`).set('Cookie', cookie))).toEqual(['Press (banca)']);
    const bad = await request(app).get(`${BASE}?categoryId=nope`).set('Cookie', cookie);
    expect(bad.status).toBe(400);
  });
});

describe('PUT and DELETE /exercises/:id/image', () => {
  it('uploads a photo and answers with imageUrl, never publicId or provider data', async () => {
    const cookie = await signIn();
    const exercise = await createTestExercise();
    const res = await request(app).put(`${BASE}/${exercise.id}/image`).set('Cookie', cookie).attach('image', buildImage('png'), attachOptions('png'));
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Foto actualizada.');
    expect(res.body.data.imageUrl).toMatch(/^https:\/\/stub\.invalid\/exercises\//);
    expect(JSON.stringify(res.body)).not.toMatch(/publicId/i);
    const replaced = await request(app).put(`${BASE}/${exercise.id}/image`).set('Cookie', cookie).attach('image', buildImage('gif'), attachOptions('gif'));
    expect(replaced.status).toBe(200);
    expect(replaced.body.data.imageUrl).not.toBe(res.body.data.imageUrl);
  });

  it('removes the photo, idempotently', async () => {
    const cookie = await signIn();
    const exercise = await createTestExercise();
    await request(app).put(`${BASE}/${exercise.id}/image`).set('Cookie', cookie).attach('image', buildImage('jpeg'), attachOptions('jpeg'));
    const removed = await request(app).delete(`${BASE}/${exercise.id}/image`).set('Cookie', cookie);
    expect(removed.status).toBe(200);
    expect(removed.body).toMatchObject({ message: 'Foto eliminada.', data: { imageUrl: null } });
    expect((await request(app).delete(`${BASE}/${exercise.id}/image`).set('Cookie', cookie)).status).toBe(200);
  });

  it('answers 404 for a malformed or unknown id', async () => {
    const cookie = await signIn();
    for (const id of ['abc', MISSING]) {
      const put = await request(app).put(`${BASE}/${id}/image`).set('Cookie', cookie).attach('image', buildImage('png'), attachOptions('png'));
      expect(put.status).toBe(404);
      expect((await request(app).delete(`${BASE}/${id}/image`).set('Cookie', cookie)).status).toBe(404);
    }
  });

  it('rejects HTML disguised as a PNG, a missing file and a heavy file', async () => {
    const cookie = await signIn();
    const exercise = await createTestExercise();
    const url = `${BASE}/${exercise.id}/image`;
    const fake = await request(app).put(url).set('Cookie', cookie).attach('image', Buffer.from('<html><script>alert(1)</script></html>'), attachOptions('png'));
    expect(fake.status).toBe(400);
    expect(fake.body.message).toBe('Ese archivo no es una imagen JPG, PNG, WebP o GIF.');
    const none = await request(app).put(url).set('Cookie', cookie);
    expect(none.status).toBe(400);
    expect(none.body.message).toBe('Elige una imagen para subir.');
    const heavy = await request(app).put(url).set('Cookie', cookie).attach('image', buildLargeBuffer('png', 2 * 1024 * 1024 + 1024), attachOptions('png'));
    expect(heavy.status).toBe(413);
    expect(heavy.body.message).toBe('La imagen pesa más de 2 MB.');
    expect((await Exercise.findById(exercise.id))?.image).toBeNull();
  });

  it('audits the photo changes without the url or the storage id', async () => {
    const cookie = await signIn();
    const exercise = await createTestExercise();
    await request(app).put(`${BASE}/${exercise.id}/image`).set('Cookie', cookie).attach('image', buildImage('webp'), attachOptions('webp'));
    await request(app).delete(`${BASE}/${exercise.id}/image`).set('Cookie', cookie);
    const entries = await AuditLog.find({ action: /^exercise\.image_/ }).sort({ createdAt: 1, _id: 1 });
    expect(entries.map((entry) => entry.action)).toEqual(['exercise.image_updated', 'exercise.image_removed']);
    expect(JSON.stringify(entries)).not.toMatch(/stub\.invalid|publicId/);
  });
});
