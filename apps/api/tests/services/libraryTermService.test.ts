import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { ExerciseCategory } from '../../src/models/ExerciseCategory';
import { ExerciseEquipment } from '../../src/models/ExerciseEquipment';
import { createCategoryService, createEquipmentService } from '../../src/services/libraryTermService';
import { TEST_ACTOR, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('library_term_service_test');

const categories = () => createCategoryService({ audit: createTestAudit() });
const equipment = () => createEquipmentService({ audit: createTestAudit() });
const missingId = () => new Types.ObjectId().toString();

describe('libraryTermService.list', () => {
  it('hides archived terms unless asked, sorted by name without accents', async () => {
    const s = categories();
    await s.create({ name: 'Zancadas' }, TEST_ACTOR);
    await s.create({ name: 'Ángulo' }, TEST_ACTOR);
    const old = await s.create({ name: 'Bíceps' }, TEST_ACTOR);
    await s.update(old.id, { active: false }, TEST_ACTOR);

    expect((await s.list({ includeArchived: false })).map((term) => term.name)).toEqual(['Ángulo', 'Zancadas']);
    expect((await s.list({ includeArchived: true })).map((term) => [term.name, term.active])).toEqual([
      ['Ángulo', true],
      ['Bíceps', false],
      ['Zancadas', true],
    ]);
  });

  it('marks seeded terms as not custom and her own as custom', async () => {
    await ExerciseCategory.create({ name: 'Pecho', seedKey: 'chest' });
    const own = await categories().create({ name: 'Mi grupo' }, TEST_ACTOR);
    expect(own.isCustom).toBe(true);
    const all = await categories().list({ includeArchived: false });
    expect(all.find((term) => term.name === 'Pecho')?.isCustom).toBe(false);
  });

  it('keeps categories and equipment in separate collections', async () => {
    await categories().create({ name: 'Pecho' }, TEST_ACTOR);
    expect(await equipment().list({ includeArchived: true })).toEqual([]);
  });
});

describe('libraryTermService.create', () => {
  it('rejects a repeated name ignoring case and accents, with the wording of each kind', async () => {
    await categories().create({ name: 'Bíceps' }, TEST_ACTOR);
    await expect(categories().create({ name: ' BICEPS ' }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Ya tienes una categoría con ese nombre.',
    });
    await equipment().create({ name: 'Barra' }, TEST_ACTOR);
    await expect(equipment().create({ name: 'barra' }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Ya tienes un equipo con ese nombre.',
    });
  });
});

describe('libraryTermService.update', () => {
  it('renames, archives and reactivates, keeping the unique key in step', async () => {
    const s = categories();
    const term = await s.create({ name: 'Espalda' }, TEST_ACTOR);
    expect((await s.update(term.id, { name: 'Dorsales' }, TEST_ACTOR)).name).toBe('Dorsales');
    await expect(s.create({ name: 'dorsales' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
    await s.create({ name: 'Espalda' }, TEST_ACTOR);

    expect((await s.update(term.id, { active: false }, TEST_ACTOR)).active).toBe(false);
    expect((await s.update(term.id, { active: true }, TEST_ACTOR)).active).toBe(true);
  });

  it('answers 409 when renaming onto an existing name', async () => {
    const s = equipment();
    await s.create({ name: 'Barra' }, TEST_ACTOR);
    const other = await s.create({ name: 'Polea' }, TEST_ACTOR);
    await expect(s.update(other.id, { name: 'BARRA' }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Ya tienes un equipo con ese nombre.',
    });
  });

  it('answers 404 for a malformed or missing id, with the wording of each kind', async () => {
    await expect(categories().update('not-an-id', { active: false }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 404,
      message: 'No encontramos esa categoría.',
    });
    await expect(equipment().update(missingId(), { active: false }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 404,
      message: 'No encontramos ese equipo.',
    });
  });
});

describe('libraryTermService.assertActive', () => {
  it('passes for an active term', async () => {
    const term = await categories().create({ name: 'Pecho' }, TEST_ACTOR);
    await expect(categories().assertActive(term.id)).resolves.toBeUndefined();
  });

  it('answers 400 for a missing, malformed or archived term, with the wording of each kind', async () => {
    const term = await categories().create({ name: 'Pecho' }, TEST_ACTOR);
    await categories().update(term.id, { active: false }, TEST_ACTOR);
    await expect(categories().assertActive(term.id)).rejects.toMatchObject({ statusCode: 400, message: 'Esa categoría está archivada.' });
    await expect(categories().assertActive(missingId())).rejects.toMatchObject({ statusCode: 400, message: 'Esa categoría ya no existe.' });
    await expect(categories().assertActive('nope')).rejects.toMatchObject({ statusCode: 400, message: 'Esa categoría ya no existe.' });

    const gear = await equipment().create({ name: 'Barra' }, TEST_ACTOR);
    await equipment().update(gear.id, { active: false }, TEST_ACTOR);
    await expect(equipment().assertActive(gear.id)).rejects.toMatchObject({ statusCode: 400, message: 'Ese equipo está archivado.' });
    await expect(equipment().assertActive(missingId())).rejects.toMatchObject({ statusCode: 400, message: 'Ese equipo ya no existe.' });
  });
});

describe('libraryTermService.namesById', () => {
  it('resolves names for the given ids, archived ones included, ignoring bad ids', async () => {
    const s = categories();
    const a = await s.create({ name: 'Pecho' }, TEST_ACTOR);
    const b = await s.create({ name: 'Espalda' }, TEST_ACTOR);
    await s.update(b.id, { active: false }, TEST_ACTOR);
    const names = await s.namesById([a.id, b.id, 'nope', missingId()]);
    expect(names.get(a.id)).toBe('Pecho');
    expect(names.get(b.id)).toBe('Espalda');
    expect(names.size).toBe(2);
  });
});

describe('libraryTermService audit', () => {
  it('records ids and field names only: never the name', async () => {
    const s = categories();
    const term = await s.create({ name: 'Nombre-muy-particular' }, TEST_ACTOR);
    await s.update(term.id, { name: 'Otro-nombre-particular', active: false }, TEST_ACTOR);
    await equipment().create({ name: 'Equipo-particular' }, TEST_ACTOR);

    const logs = await AuditLog.find({ module: 'library' }).sort({ createdAt: 1, _id: 1 }).lean();
    expect(logs.map((log) => log.action)).toEqual([
      'exercise_category.created',
      'exercise_category.updated',
      'exercise_equipment.created',
    ]);
    expect(logs[1]?.after).toEqual({ fields: ['name', 'active'] });
    expect(JSON.stringify(logs)).not.toMatch(/particular/);
    expect(await ExerciseEquipment.countDocuments()).toBe(1);
  });
});
