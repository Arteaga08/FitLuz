import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Exercise } from '../../src/models/Exercise';
import { ExerciseCategory } from '../../src/models/ExerciseCategory';
import { ExerciseEquipment } from '../../src/models/ExerciseEquipment';
import { Food } from '../../src/models/Food';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('library_models_test');

const buildExercise = (overrides: Record<string, unknown> = {}) => ({
  name: 'Press de banca',
  categoryId: new Types.ObjectId(),
  equipmentId: new Types.ObjectId(),
  ...overrides,
});

describe.each([
  ['ExerciseCategory', ExerciseCategory],
  ['ExerciseEquipment', ExerciseEquipment],
])('%s model', (_name, Model) => {
  it('trims the name, derives a normalized key and defaults to active', async () => {
    const term = await Model.create({ name: '  Bíceps ' });
    expect(term.name).toBe('Bíceps');
    expect(term.nameKey).toBe('biceps');
    expect(term.active).toBe(true);
  });

  it('rejects names that differ only by case or accents', async () => {
    await Model.create({ name: 'Bíceps' });
    await expect(Model.create({ name: 'biceps' })).rejects.toMatchObject({ code: 11000 });
    await expect(Model.create({ name: 'BÍCEPS' })).rejects.toMatchObject({ code: 11000 });
  });

  it('rejects an empty name and one longer than 40 characters', async () => {
    await expect(Model.create({ name: '   ' })).rejects.toThrow();
    await expect(Model.create({ name: 'x'.repeat(41) })).rejects.toThrow();
  });

  it('allows many documents without a seedKey but not two with the same one', async () => {
    await Model.create({ name: 'Uno' });
    await Model.create({ name: 'Dos' });
    await Model.create({ name: 'Tres', seedKey: 'tres' });
    await expect(Model.create({ name: 'Cuatro', seedKey: 'tres' })).rejects.toMatchObject({ code: 11000 });
  });
});

describe('Exercise model', () => {
  it('requires a category and an equipment', async () => {
    await expect(Exercise.create(buildExercise({ categoryId: undefined }))).rejects.toThrow();
    await expect(Exercise.create(buildExercise({ equipmentId: undefined }))).rejects.toThrow();
  });

  it('derives the key, defaults to active with no image', async () => {
    const exercise = await Exercise.create(buildExercise({ name: '  Sentadilla búlgara ' }));
    expect(exercise.nameKey).toBe('sentadilla bulgara');
    expect(exercise.active).toBe(true);
    expect(exercise.image).toBeNull();
  });

  it('rejects the same name without case or accents, in any category', async () => {
    await Exercise.create(buildExercise({ name: 'Remo con barra' }));
    await expect(Exercise.create(buildExercise({ name: 'REMO CON BARRA' }))).rejects.toMatchObject({ code: 11000 });
  });

  it('stores the image reference and rejects names over 80 characters', async () => {
    const exercise = await Exercise.create(buildExercise({ image: { url: 'https://x.test/a.png', publicId: 'exercises/a' } }));
    expect(exercise.image).toMatchObject({ url: 'https://x.test/a.png', publicId: 'exercises/a' });
    await expect(Exercise.create(buildExercise({ name: 'x'.repeat(81) }))).rejects.toThrow();
  });

  it('allows many without a seedKey but not a repeated one', async () => {
    await Exercise.create(buildExercise({ name: 'A' }));
    await Exercise.create(buildExercise({ name: 'B' }));
    await Exercise.create(buildExercise({ name: 'C', seedKey: 'c' }));
    await expect(Exercise.create(buildExercise({ name: 'D', seedKey: 'c' }))).rejects.toMatchObject({ code: 11000 });
  });
});

describe('Food model', () => {
  it('derives the key and defaults to an empty portion', async () => {
    const food = await Food.create({ name: '  Aguacate ' });
    expect(food.name).toBe('Aguacate');
    expect(food.nameKey).toBe('aguacate');
    expect(food.defaultPortion).toBe('');
  });

  it('rejects the same food without case or accents, and portions over 60 characters', async () => {
    await Food.create({ name: 'Plátano' });
    await expect(Food.create({ name: 'platano' })).rejects.toMatchObject({ code: 11000 });
    await expect(Food.create({ name: 'Otro', defaultPortion: 'x'.repeat(61) })).rejects.toThrow();
  });
});
