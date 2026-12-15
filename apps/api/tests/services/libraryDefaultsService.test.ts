import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES, DEFAULT_EQUIPMENT, DEFAULT_EXERCISES } from '../../src/config/libraryDefaults';
import { AuditLog } from '../../src/models/AuditLog';
import { Exercise } from '../../src/models/Exercise';
import { ExerciseCategory } from '../../src/models/ExerciseCategory';
import { ExerciseEquipment } from '../../src/models/ExerciseEquipment';
import { createLibraryDefaultsService } from '../../src/services/libraryDefaultsService';
import { normalizeText } from '../../src/utils/normalizeText';
import { createTestAudit } from '../helpers/patientFixtures';
import { createTestCategory, createTestEquipment, createTestExercise } from '../helpers/libraryFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('library_defaults_service_test');

const service = () => createLibraryDefaultsService({ audit: createTestAudit() });
const TOTAL = DEFAULT_CATEGORIES.length + DEFAULT_EQUIPMENT.length + DEFAULT_EXERCISES.length;

describe('library defaults measure', () => {
  it('seeds the seven sample exercises measured by time and the rest by reps and weight', async () => {
    await service().seed();
    const stored = await Exercise.find().lean();
    expect(stored.filter((exercise) => exercise.measure === 'time').map((exercise) => exercise.name).sort()).toEqual(
      DEFAULT_EXERCISES.filter((exercise) => exercise.measure === 'time').map((exercise) => exercise.name).sort(),
    );
    expect(stored.filter((exercise) => exercise.measure === 'time')).toHaveLength(7);
    expect(stored.filter((exercise) => exercise.measure === 'reps_weight')).toHaveLength(29);
  });
});

describe('library defaults data', () => {
  it('has 12 categories, 8 equipment and 3 sample exercises per category', () => {
    expect(DEFAULT_CATEGORIES).toHaveLength(12);
    expect(DEFAULT_EQUIPMENT).toHaveLength(8);
    expect(DEFAULT_EXERCISES).toHaveLength(36);
    for (const category of DEFAULT_CATEGORIES) {
      expect(DEFAULT_EXERCISES.filter((exercise) => exercise.categoryKey === category.key)).toHaveLength(3);
    }
  });

  it('only references categories and equipment that exist in the file', () => {
    const categoryKeys = new Set(DEFAULT_CATEGORIES.map((item) => item.key));
    const equipmentKeys = new Set(DEFAULT_EQUIPMENT.map((item) => item.key));
    for (const exercise of DEFAULT_EXERCISES) {
      expect(categoryKeys.has(exercise.categoryKey), exercise.key).toBe(true);
      expect(equipmentKeys.has(exercise.equipmentKey), exercise.key).toBe(true);
    }
  });

  it('has unique keys and unique names (ignoring case and accents) within each list', () => {
    for (const list of [DEFAULT_CATEGORIES, DEFAULT_EQUIPMENT, DEFAULT_EXERCISES]) {
      expect(new Set(list.map((item) => item.key)).size).toBe(list.length);
      expect(new Set(list.map((item) => normalizeText(item.name))).size).toBe(list.length);
    }
  });
});

describe('libraryDefaultsService.seed', () => {
  it('creates everything on an empty database and reports the counts', async () => {
    const result = await service().seed();
    expect(result).toEqual({ categories: 12, equipment: 8, exercises: 36, skipped: 0 });
    expect(await ExerciseCategory.countDocuments()).toBe(12);
    expect(await ExerciseEquipment.countDocuments()).toBe(8);
    expect(await Exercise.countDocuments()).toBe(36);
  });

  it('links every exercise to its category and equipment, all active, flagged as not custom', async () => {
    await service().seed();
    const bench = await Exercise.findOne({ seedKey: 'bench-press' });
    const category = await ExerciseCategory.findById(bench?.categoryId);
    const equipment = await ExerciseEquipment.findById(bench?.equipmentId);
    expect(category?.name).toBe('Pecho');
    expect(equipment?.name).toBe('Barra');
    expect(await Exercise.countDocuments({ active: false })).toBe(0);
    expect(await Exercise.countDocuments({ seedKey: { $exists: false } })).toBe(0);
    expect(bench?.image).toBeNull();
  });

  it('run twice does not duplicate anything', async () => {
    const s = service();
    await s.seed();
    const second = await s.seed();
    expect(second).toEqual({ categories: 0, equipment: 0, exercises: 0, skipped: TOTAL });
    expect(await ExerciseCategory.countDocuments()).toBe(12);
    expect(await Exercise.countDocuments()).toBe(36);
  });

  it('does not overwrite her edits nor revive what she archived', async () => {
    const s = service();
    await s.seed();
    await ExerciseCategory.updateOne({ seedKey: 'chest' }, { name: 'Tórax' });
    await ExerciseCategory.findOne({ seedKey: 'chest' }).then((doc) => doc?.save());
    await Exercise.updateOne({ seedKey: 'bench-press' }, { active: false });
    const renamed = await Exercise.findOne({ seedKey: 'push-up' });
    if (renamed) {
      renamed.name = 'Lagartijas';
      await renamed.save();
    }

    await s.seed();

    expect((await ExerciseCategory.findOne({ seedKey: 'chest' }))?.name).toBe('Tórax');
    expect(await ExerciseCategory.countDocuments({ name: 'Pecho' })).toBe(0);
    expect((await Exercise.findOne({ seedKey: 'bench-press' }))?.active).toBe(false);
    expect((await Exercise.findOne({ seedKey: 'push-up' }))?.name).toBe('Lagartijas');
    expect(await Exercise.countDocuments()).toBe(36);
  });

  it('does not place new samples in a category she archived', async () => {
    await ExerciseCategory.create({ name: 'Pecho', seedKey: 'chest', active: false });
    const result = await service().seed();
    expect(result.exercises).toBe(33);
    expect(await Exercise.countDocuments({ seedKey: { $in: ['bench-press', 'push-up'] } })).toBe(0);
  });

  it('skips a sample that collides by name with her own exercise, and still seeds the rest', async () => {
    const own = await createTestExercise({ name: 'press de banca con barra' });
    const result = await service().seed();
    expect(result.exercises).toBe(35);
    expect(result.skipped).toBe(1);
    expect(await Exercise.countDocuments()).toBe(36);
    expect(await Exercise.findOne({ seedKey: 'bench-press' })).toBeNull();
    expect((await Exercise.findById(own.id))?.seedKey).toBeUndefined();
  });

  it('reuses her own category and equipment when the name already exists, linking the samples to them', async () => {
    const category = await createTestCategory({ name: 'pecho' });
    const equipment = await createTestEquipment({ name: 'BARRA' });
    const result = await service().seed();

    expect(result.categories).toBe(11);
    expect(result.equipment).toBe(7);
    expect(result.skipped).toBe(2);
    expect(await ExerciseCategory.countDocuments()).toBe(12);
    const bench = await Exercise.findOne({ seedKey: 'bench-press' });
    expect(bench?.categoryId.toString()).toBe(category.id);
    expect(bench?.equipmentId.toString()).toBe(equipment.id);
  });

  it('writes one system audit entry with counts only', async () => {
    await service().seed();
    const logs = await AuditLog.find({ action: 'library.seeded' }).lean();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ actorType: 'system', module: 'library', after: { categories: 12, equipment: 8, exercises: 36, skipped: 0 } });
    expect(JSON.stringify(logs)).not.toContain('Pecho');
  });
});
