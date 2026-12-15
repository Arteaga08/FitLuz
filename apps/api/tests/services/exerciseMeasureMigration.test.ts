import { describe, expect, it } from 'vitest';
import { Exercise } from '../../src/models/Exercise';
import { createExerciseMeasureMigration, TIME_NAME_KEYS } from '../../src/services/exerciseMeasureMigration';
import { normalizeText } from '../../src/utils/normalizeText';
import { createTestCategory, createTestEquipment } from '../helpers/libraryFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('exercise_measure_migration_test');

const TIME_NAMES = [
  'Plancha',
  'Caminata en caminadora',
  'Bicicleta estática',
  'Saltos de tijera',
  'Movilidad de cadera',
  'Rotación torácica',
  'Estiramiento de isquiotibiales con banda',
];

// Inserts through the native driver, like the documents saved before F7x: no `measure` field at all.
const insertLegacy = async (names: string[]) => {
  const categoryId = (await createTestCategory({ name: 'Cat' })).id;
  const equipmentId = (await createTestEquipment({ name: 'Eq' })).id;
  await Exercise.collection.insertMany(names.map((name) => ({ name, nameKey: normalizeText(name), categoryId, equipmentId, active: true })));
};

const measures = async () => Object.fromEntries((await Exercise.collection.find().toArray()).map((doc) => [doc.name, doc.measure]));

describe('exerciseMeasureMigration', () => {
  it('knows exactly the seven exercises measured by time', () => {
    expect(TIME_NAME_KEYS.size).toBe(7);
  });

  it('moves the seven to time and the rest (her own included) to reps_weight, deleting nothing', async () => {
    await insertLegacy([...TIME_NAMES, 'Sentadilla Hack', 'Press de banca con barra']);
    const result = await createExerciseMeasureMigration(Exercise.collection as never).run({ dryRun: false });
    expect(result).toMatchObject({ dryRun: false, toTime: 7, toRepsWeight: 2 });
    const stored = await measures();
    for (const name of TIME_NAMES) expect(stored[name]).toBe('time');
    expect(stored['Sentadilla Hack']).toBe('reps_weight');
    expect(stored['Press de banca con barra']).toBe('reps_weight');
    expect(await Exercise.countDocuments()).toBe(9);
  });

  it('matches the name ignoring case and accents', async () => {
    await insertLegacy(['PLANCHA', 'bicicleta estatica']);
    await createExerciseMeasureMigration(Exercise.collection as never).run({ dryRun: false });
    expect(await measures()).toEqual({ PLANCHA: 'time', 'bicicleta estatica': 'time' });
  });

  it('a dry run reports the changes and writes nothing', async () => {
    await insertLegacy(['Plancha', 'Sentadilla Hack']);
    const result = await createExerciseMeasureMigration(Exercise.collection as never).run({ dryRun: true });
    expect(result.changes.map((change) => [change.name, change.measure])).toEqual([
      ['Plancha', 'time'],
      ['Sentadilla Hack', 'reps_weight'],
    ]);
    expect(Object.values(await measures())).toEqual([undefined, undefined]);
  });

  it('is idempotent and never overrides a value chosen afterwards', async () => {
    await insertLegacy(['Plancha', 'Sentadilla Hack']);
    const migration = createExerciseMeasureMigration(Exercise.collection as never);
    await migration.run({ dryRun: false });
    await Exercise.updateOne({ name: 'Plancha' }, { measure: 'reps_weight' });
    await Exercise.updateOne({ name: 'Sentadilla Hack' }, { measure: 'time' });
    const again = await migration.run({ dryRun: false });
    expect(again.changes).toEqual([]);
    expect(await measures()).toEqual({ Plancha: 'reps_weight', 'Sentadilla Hack': 'time' });
  });
});
