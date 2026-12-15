import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Exercise } from '../../src/models/Exercise';
import { createExerciseService } from '../../src/services/exerciseService';
import { createCategoryService, createEquipmentService } from '../../src/services/libraryTermService';
import { TEST_ACTOR, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('exercise_service_test');

const build = () => {
  const audit = createTestAudit();
  const categories = createCategoryService({ audit });
  const equipment = createEquipmentService({ audit });
  const exercises = createExerciseService({ audit, categories, equipment });
  return { categories, equipment, exercises };
};

const setup = async () => {
  const s = build();
  const chest = await s.categories.create({ name: 'Pecho' }, TEST_ACTOR);
  const back = await s.categories.create({ name: 'Espalda' }, TEST_ACTOR);
  const dumbbells = await s.equipment.create({ name: 'Mancuernas' }, TEST_ACTOR);
  const bar = await s.equipment.create({ name: 'Barra' }, TEST_ACTOR);
  return { ...s, chest, back, dumbbells, bar };
};

describe('exerciseService.create', () => {
  it('creates an exercise and returns the DTO with category and equipment names, no image and no storage id', async () => {
    const { exercises, chest, dumbbells } = await setup();
    const dto = await exercises.create({ name: '  Press de banca ', categoryId: chest.id, equipmentId: dumbbells.id }, TEST_ACTOR);
    expect(dto).toEqual({
      id: expect.any(String),
      name: 'Press de banca',
      measure: 'reps_weight',
      categoryId: chest.id,
      categoryName: 'Pecho',
      equipmentId: dumbbells.id,
      equipmentName: 'Mancuernas',
      imageUrl: null,
      isCustom: true,
      active: true,
    });
  });

  it('measures by reps and weight by default and by time when asked', async () => {
    const { exercises, chest, dumbbells } = await setup();
    const normal = await exercises.create({ name: 'Press', categoryId: chest.id, equipmentId: dumbbells.id }, TEST_ACTOR);
    const timed = await exercises.create({ name: 'Plancha', measure: 'time', categoryId: chest.id, equipmentId: dumbbells.id }, TEST_ACTOR);
    expect([normal.measure, timed.measure]).toEqual(['reps_weight', 'time']);
    const changed = await exercises.update(normal.id, { measure: 'time' }, TEST_ACTOR);
    expect(changed.measure).toBe('time');
    expect((await exercises.update(timed.id, { name: 'Plancha lateral' }, TEST_ACTOR)).measure).toBe('time');
  });

  it('answers 409 for a repeated name ignoring case and accents, even in another category', async () => {
    const { exercises, chest, back, bar } = await setup();
    await exercises.create({ name: 'Remo con barra', categoryId: back.id, equipmentId: bar.id }, TEST_ACTOR);
    await expect(exercises.create({ name: 'REMO CON BARRA', categoryId: chest.id, equipmentId: bar.id }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Ya tienes un ejercicio con ese nombre.',
    });
  });

  it('answers 400 for an archived or missing category or equipment', async () => {
    const { exercises, categories, equipment, chest, dumbbells } = await setup();
    await categories.update(chest.id, { active: false }, TEST_ACTOR);
    await expect(exercises.create({ name: 'A', categoryId: chest.id, equipmentId: dumbbells.id }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 400,
      message: 'Esa categoría está archivada.',
    });
    await equipment.update(dumbbells.id, { active: false }, TEST_ACTOR);
    const other = await categories.create({ name: 'Hombro' }, TEST_ACTOR);
    await expect(exercises.create({ name: 'B', categoryId: other.id, equipmentId: dumbbells.id }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 400,
      message: 'Ese equipo está archivado.',
    });
    await expect(
      exercises.create({ name: 'C', categoryId: new Types.ObjectId().toString(), equipmentId: dumbbells.id }, TEST_ACTOR),
    ).rejects.toMatchObject({ statusCode: 400, message: 'Esa categoría ya no existe.' });
    expect(await Exercise.countDocuments()).toBe(0);
  });
});

describe('exerciseService.get', () => {
  it('answers 404 for a malformed or missing id', async () => {
    const { exercises } = build();
    await expect(exercises.get('nope')).rejects.toMatchObject({ statusCode: 404, message: 'No encontramos ese ejercicio.' });
    await expect(exercises.get(new Types.ObjectId().toString())).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('exerciseService.update', () => {
  it('edits fields, including archiving, and audits field names only', async () => {
    const { exercises, back, bar, chest, dumbbells } = await setup();
    const created = await exercises.create({ name: 'Press', categoryId: chest.id, equipmentId: dumbbells.id }, TEST_ACTOR);
    const updated = await exercises.update(
      created.id,
      { name: 'Press inclinado', categoryId: back.id, equipmentId: bar.id, active: false },
      TEST_ACTOR,
    );
    expect(updated).toMatchObject({ name: 'Press inclinado', categoryName: 'Espalda', equipmentName: 'Barra', active: false });

    const logs = await AuditLog.find({ module: 'library', action: /^exercise\./ }).sort({ createdAt: 1, _id: 1 }).lean();
    expect(logs.map((log) => log.action)).toEqual(['exercise.created', 'exercise.updated']);
    expect(logs[1]?.after).toEqual({ fields: ['name', 'categoryId', 'equipmentId', 'active'] });
    expect(JSON.stringify(logs)).not.toMatch(/inclinado/);
  });

  it('refuses to move an exercise into an archived category, but lets it keep its own archived one', async () => {
    const { exercises, categories, chest, back, dumbbells } = await setup();
    const created = await exercises.create({ name: 'Press', categoryId: chest.id, equipmentId: dumbbells.id }, TEST_ACTOR);
    await categories.update(back.id, { active: false }, TEST_ACTOR);
    await expect(exercises.update(created.id, { categoryId: back.id }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 400,
      message: 'Esa categoría está archivada.',
    });

    await categories.update(chest.id, { active: false }, TEST_ACTOR);
    const renamed = await exercises.update(created.id, { name: 'Press plano', categoryId: chest.id }, TEST_ACTOR);
    expect(renamed.name).toBe('Press plano');
    expect(renamed.categoryName).toBe('Pecho');
  });

  it('treats the current id as unchanged even when sent in uppercase', async () => {
    const { exercises, categories, chest, dumbbells } = await setup();
    const created = await exercises.create({ name: 'Press', categoryId: chest.id, equipmentId: dumbbells.id }, TEST_ACTOR);
    await categories.update(chest.id, { active: false }, TEST_ACTOR);
    const updated = await exercises.update(created.id, { categoryId: chest.id.toUpperCase() }, TEST_ACTOR);
    expect(updated.categoryId).toBe(chest.id);
  });

  it('answers 409 when renaming onto an existing name and 404 for a missing exercise', async () => {
    const { exercises, chest, dumbbells } = await setup();
    await exercises.create({ name: 'Press', categoryId: chest.id, equipmentId: dumbbells.id }, TEST_ACTOR);
    const other = await exercises.create({ name: 'Fondos', categoryId: chest.id, equipmentId: dumbbells.id }, TEST_ACTOR);
    await expect(exercises.update(other.id, { name: 'press' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
    await expect(exercises.update(new Types.ObjectId().toString(), { active: false }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('exerciseService.list', () => {
  const seedList = async () => {
    const s = await setup();
    const make = (name: string, categoryId: string, equipmentId: string) => s.exercises.create({ name, categoryId, equipmentId }, TEST_ACTOR);
    await make('Sentadilla', s.back.id, s.bar.id);
    await make('Press de banca', s.chest.id, s.bar.id);
    await make('Aperturas', s.chest.id, s.dumbbells.id);
    return s;
  };

  it('groups by category, then sorts by name without accents, paginates and returns names', async () => {
    const { exercises } = await seedList();
    const page = await exercises.list({ limit: '2' });
    expect(page.items.map((item) => item.categoryName)).toEqual([page.items[0]?.categoryName, 'Pecho']);
    expect(page.items.map((item) => item.name)).toEqual(['Sentadilla', 'Aperturas']);
    expect(page.items[1]).toMatchObject({ categoryName: 'Pecho', equipmentName: 'Mancuernas' });
    expect(page.meta).toEqual({ total: 3, page: 1, limit: 2, pages: 2 });
    expect((await exercises.list({ limit: '2', page: '2' })).items.map((item) => item.name)).toEqual(['Press de banca']);
  });

  it('filters by category and by equipment', async () => {
    const { exercises, chest, bar } = await seedList();
    expect((await exercises.list({ categoryId: chest.id })).items.map((item) => item.name)).toEqual(['Aperturas', 'Press de banca']);
    expect((await exercises.list({ equipmentId: bar.id })).items.map((item) => item.name)).toEqual(['Sentadilla', 'Press de banca']);
    expect((await exercises.list({ categoryId: chest.id, equipmentId: bar.id })).items.map((item) => item.name)).toEqual(['Press de banca']);
  });

  it('searches by a fragment ignoring accents and case', async () => {
    const { exercises } = await seedList();
    expect((await exercises.list({ search: 'PRÉSS' })).items.map((item) => item.name)).toEqual(['Press de banca']);
    expect((await exercises.list({ search: 'ent' })).items.map((item) => item.name)).toEqual(['Sentadilla']);
  });

  it('treats regex characters in the search as plain text', async () => {
    const { exercises, chest, bar } = await seedList();
    await exercises.create({ name: 'Press (banca)', categoryId: chest.id, equipmentId: bar.id }, TEST_ACTOR);
    expect((await exercises.list({ search: 'press (banca)' })).items.map((item) => item.name)).toEqual(['Press (banca)']);
    expect((await exercises.list({ search: '.*' })).items).toEqual([]);
    // A lone "(" is just a character: it matches the name that contains it, and does not blow up as a pattern.
    expect((await exercises.list({ search: '(' })).items.map((item) => item.name)).toEqual(['Press (banca)']);
  });

  it('hides archived exercises unless includeArchived is "true"', async () => {
    const { exercises } = await seedList();
    const press = (await exercises.list({ search: 'press' })).items[0];
    await exercises.update(press?.id ?? '', { active: false }, TEST_ACTOR);
    expect((await exercises.list({})).items.map((item) => item.name)).toEqual(['Sentadilla', 'Aperturas']);
    expect((await exercises.list({ includeArchived: 'true' })).items).toHaveLength(3);
    expect((await exercises.list({ includeArchived: 'false' })).items).toHaveLength(2);
  });

  it('still shows the category name of exercises whose category was archived', async () => {
    const { exercises, categories, chest } = await seedList();
    await categories.update(chest.id, { active: false }, TEST_ACTOR);
    const rows = (await exercises.list({ categoryId: chest.id })).items;
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.categoryName === 'Pecho')).toBe(true);
  });
});

describe('exerciseService.snapshotsByIds', () => {
  it('returns the exercise, category and equipment names by exercise id', async () => {
    const { exercises, chest, dumbbells } = await setup();
    const press = await exercises.create({ name: 'Press de banca', categoryId: chest.id, equipmentId: dumbbells.id }, TEST_ACTOR);
    const snapshots = await exercises.snapshotsByIds([press.id]);
    expect(snapshots.get(press.id)).toEqual({ name: 'Press de banca', measure: 'reps_weight', categoryName: 'Pecho', equipmentName: 'Mancuernas' });
  });

  it('includes archived exercises and archived categories', async () => {
    const { exercises, categories, chest, dumbbells } = await setup();
    const press = await exercises.create({ name: 'Press de banca', categoryId: chest.id, equipmentId: dumbbells.id }, TEST_ACTOR);
    await exercises.update(press.id, { active: false }, TEST_ACTOR);
    await categories.update(chest.id, { active: false }, TEST_ACTOR);
    expect((await exercises.snapshotsByIds([press.id])).get(press.id)).toMatchObject({ categoryName: 'Pecho' });
  });

  it('skips malformed and unknown ids and de-duplicates', async () => {
    const { exercises, chest, dumbbells } = await setup();
    const press = await exercises.create({ name: 'Press de banca', categoryId: chest.id, equipmentId: dumbbells.id }, TEST_ACTOR);
    const snapshots = await exercises.snapshotsByIds([press.id, press.id, 'nope', new Types.ObjectId().toString()]);
    expect([...snapshots.keys()]).toEqual([press.id]);
  });

  it('returns an empty map for no ids', async () => {
    const { exercises } = await setup();
    expect((await exercises.snapshotsByIds([])).size).toBe(0);
  });
});
