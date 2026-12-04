import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Patient } from '../../src/models/Patient';
import { createTagService } from '../../src/services/tagService';
import { TEST_ACTOR, buildPatientInput, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('tag_service_test');

const service = () => createTagService({ audit: createTestAudit() });
const missingId = () => new Types.ObjectId().toString();

describe('tagService', () => {
  it('creates, lists sorted by name and returns plain DTOs', async () => {
    const s = service();
    await s.create({ name: 'Vegetariana' }, TEST_ACTOR);
    await s.create({ name: 'Ácido úrico', color: '#112233' }, TEST_ACTOR);
    const list = await s.list();
    expect(list.map((tag) => tag.name)).toEqual(['Ácido úrico', 'Vegetariana']);
    expect(list[0]).toEqual({ id: expect.any(String), name: 'Ácido úrico', color: '#112233' });
  });

  it('rejects a duplicate name with a friendly 409 (ignoring case and accents)', async () => {
    const s = service();
    await s.create({ name: 'Diabetes' }, TEST_ACTOR);
    await expect(s.create({ name: 'DIÁBETES' }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Ya tienes una etiqueta con ese nombre.',
    });
  });

  it('renames and recolors a tag, and rejects renaming onto an existing one', async () => {
    const s = service();
    const a = await s.create({ name: 'A' }, TEST_ACTOR);
    await s.create({ name: 'B' }, TEST_ACTOR);
    expect(await s.update(a.id, { name: 'Alta', color: '#AABBCC' }, TEST_ACTOR)).toMatchObject({ name: 'Alta', color: '#AABBCC' });
    await expect(s.update(a.id, { name: 'b' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('answers 404 for a missing tag on update and delete', async () => {
    const s = service();
    await expect(s.update(missingId(), { name: 'x' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    await expect(s.remove(missingId(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('removes the tag from every patient when it is deleted', async () => {
    const s = service();
    const tag = await s.create({ name: 'Embarazo' }, TEST_ACTOR);
    const other = await s.create({ name: 'Otra' }, TEST_ACTOR);
    const patient = await Patient.create(buildPatientInput({ tagIds: [tag.id, other.id] }));
    await s.remove(tag.id, TEST_ACTOR);
    const reloaded = await Patient.findById(patient.id);
    expect(reloaded?.tagIds.map(String)).toEqual([other.id]);
  });

  it('audits create, update and delete with ids only', async () => {
    const s = service();
    const tag = await s.create({ name: 'Embarazo' }, TEST_ACTOR);
    await s.update(tag.id, { color: '#AABBCC' }, TEST_ACTOR);
    await s.remove(tag.id, TEST_ACTOR);
    const actions = (await AuditLog.find({ module: 'tags' }).sort({ createdAt: 1 })).map((entry) => entry.action);
    expect(actions).toEqual(['tag.created', 'tag.updated', 'tag.deleted']);
    const created = await AuditLog.findOne({ action: 'tag.created' });
    expect(created?.targetId).toBe(tag.id);
    expect(JSON.stringify(created)).not.toContain('Embarazo');
  });
});
