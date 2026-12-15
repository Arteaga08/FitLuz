import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { Food } from '../../src/models/Food';
import { assertPlanRange, collectFoods, createPlanContent, parsePlanDay } from '../../src/services/planContent';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { createLibraryServicesForTest } from '../helpers/libraryFixtures';
import { buildDietInput, buildExerciseInput, buildRoutineInput, createTestExercises, buildSeries } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('plan_content_test');

const setup = () => {
  const library = createLibraryServicesForTest();
  const logger = { error: vi.fn() };
  const content = createPlanContent({ exercises: library.exerciseService, foods: library.foodService, logger });
  return { library, logger, content };
};

describe('planContent.buildRoutine', () => {
  it('takes the three name snapshots from the library, whatever the client sends', async () => {
    const { content } = setup();
    const [squat] = await createTestExercises();
    const input = buildRoutineInput([squat!.id]);
    (input.baseWeek[0]!.exercises[0] as Record<string, unknown>).nameSnapshot = 'Otro nombre';
    const routine = await content.buildRoutine(input as never);
    expect(routine.baseWeek[0]?.exercises[0]).toMatchObject({
      exerciseId: squat!.id,
      nameSnapshot: 'Sentadilla',
      series: buildSeries(4),
      rest: 60,
    });
    expect(routine.baseWeek[0]?.exercises[0]?.categoryNameSnapshot).toMatch(/^Categoría/);
    expect(routine.baseWeek[0]?.exercises[0]?.equipmentNameSnapshot).toMatch(/^Equipo/);
  });

  it('keeps each set with its type, reps and load, and the rest in seconds', async () => {
    const { content } = setup();
    const [squat] = await createTestExercises();
    const series = [
      { type: 'warmup', reps: '15', load: '20 kg' },
      { type: 'working', reps: '8-12', load: '40 kg' },
      { type: 'failure', reps: '', load: '40 kg' },
      { type: 'drop', reps: '12', load: '25 kg' },
    ];
    const baseWeek = [{ weekday: 'mon', exercises: [{ exerciseId: squat!.id, series, rest: 0 }] }];
    const [day] = await content.buildBaseWeek(baseWeek as never);
    expect(day?.exercises[0]).toMatchObject({ series, rest: 0, notes: '' });
  });

  it('copies the measure of the exercise as a snapshot, whatever the client sends', async () => {
    const { content, library } = setup();
    const [squat] = await createTestExercises();
    await library.exerciseService.update(squat!.id, { measure: 'time' }, TEST_ACTOR);
    const input = buildRoutineInput([squat!.id]);
    (input.baseWeek[0]!.exercises[0] as Record<string, unknown>).measure = 'reps_weight';
    const routine = await content.buildRoutine(input as never);
    expect(routine.baseWeek[0]?.exercises[0]?.measure).toBe('time');
  });

  it('keeps only the time of a time exercise and only reps and load of a reps_weight one', async () => {
    const { content, library } = setup();
    const [plank, squat] = await createTestExercises();
    await library.exerciseService.update(plank!.id, { measure: 'time' }, TEST_ACTOR);
    const mixed = { type: 'working', reps: '10', load: '20 kg', durationSeconds: 45 };
    const baseWeek = [
      { weekday: 'mon', exercises: [{ exerciseId: plank!.id, series: [mixed] }, { exerciseId: squat!.id, series: [mixed] }] },
    ];
    const [day] = await content.buildBaseWeek(baseWeek as never);
    expect(day?.exercises[0]?.series).toEqual([{ type: 'working', reps: '', load: '', durationSeconds: 45 }]);
    expect(day?.exercises[1]?.series).toEqual([{ type: 'working', reps: '10', load: '20 kg', durationSeconds: null }]);
  });

  it('fills the empty reps, load and rest of a set', async () => {
    const { content } = setup();
    const [squat] = await createTestExercises();
    const baseWeek = [{ weekday: 'mon', exercises: [{ exerciseId: squat!.id, series: [{ type: 'working' }] }] }];
    const [day] = await content.buildBaseWeek(baseWeek as never);
    expect(day?.exercises[0]).toMatchObject({ series: [{ type: 'working', reps: '', load: '' }], rest: null });
  });

  it('accepts archived exercises', async () => {
    const { content, library } = setup();
    const [squat] = await createTestExercises();
    await library.exerciseService.update(squat!.id, { active: false }, TEST_ACTOR);
    await expect(content.buildRoutine(buildRoutineInput([squat!.id]) as never)).resolves.toBeDefined();
  });

  it('sorts the days Monday first and the exceptions by week and day', async () => {
    const { content } = setup();
    const [squat] = await createTestExercises();
    const routine = await content.buildRoutine({
      baseWeek: [
        { weekday: 'fri', title: 'C', exercises: [] },
        { weekday: 'mon', title: 'A', exercises: [] },
      ],
      overrides: [
        { weekNumber: 2, weekday: 'wed', session: null },
        { weekNumber: 1, weekday: 'fri', session: { title: 'X', exercises: [buildExerciseInput(squat!.id)] } },
        { weekNumber: 1, weekday: 'tue', session: null },
      ],
    } as never);
    expect(routine.baseWeek.map((day) => day.weekday)).toEqual(['mon', 'fri']);
    expect(routine.overrides.map((entry) => [entry.weekNumber, entry.weekday])).toEqual([
      [1, 'tue'],
      [1, 'fri'],
      [2, 'wed'],
    ]);
    expect(routine.overrides[1]?.session?.exercises[0]?.nameSnapshot).toBe('Sentadilla');
  });

  it('rejects a repeated weekday in the base week', async () => {
    const { content } = setup();
    await expect(
      content.buildRoutine({
        baseWeek: [
          { weekday: 'mon', title: 'A', exercises: [] },
          { weekday: 'mon', title: 'B', exercises: [] },
        ],
        overrides: [],
      } as never),
    ).rejects.toMatchObject({ statusCode: 400, message: 'Ese día ya tiene una sesión.' });
  });

  it('rejects a repeated exception for the same week and day', async () => {
    const { content } = setup();
    await expect(
      content.buildRoutine({
        baseWeek: [],
        overrides: [
          { weekNumber: 1, weekday: 'mon', session: null },
          { weekNumber: 1, weekday: 'mon', session: null },
        ],
      } as never),
    ).rejects.toMatchObject({ statusCode: 400, message: 'Esa semana ya tiene una excepción para ese día.' });
  });

  it('rejects an exercise that does not exist, in the base week or in an exception', async () => {
    const { content } = setup();
    const ghost = new Types.ObjectId().toString();
    await expect(content.buildRoutine(buildRoutineInput([ghost]) as never)).rejects.toMatchObject({
      statusCode: 400,
      message: 'Algún ejercicio ya no existe.',
    });
    await expect(
      content.buildRoutine({
        baseWeek: [],
        overrides: [{ weekNumber: 1, weekday: 'mon', session: { title: 'X', exercises: [buildExerciseInput(ghost)] } }],
      } as never),
    ).rejects.toMatchObject({ statusCode: 400, message: 'Algún ejercicio ya no existe.' });
    await expect(content.buildRoutine(buildRoutineInput(['nope']) as never)).rejects.toMatchObject({ statusCode: 400 });
  });

  it('builds an empty routine', async () => {
    const { content } = setup();
    await expect(content.buildRoutine({ baseWeek: [], overrides: [] })).resolves.toEqual({ baseWeek: [], overrides: [] });
  });
});

describe('planContent.buildDiet', () => {
  it('sorts the days and fills the optional texts', () => {
    const { content } = setup();
    const diet = content.buildDiet({
      days: [
        { weekday: 'sun', meals: [{ name: 'Comida', items: [{ foodName: 'Arroz' }] }] },
        { weekday: 'mon', meals: [] },
      ],
    } as never);
    expect(diet.days.map((day) => day.weekday)).toEqual(['mon', 'sun']);
    expect(diet.days[1]?.meals[0]).toEqual({ name: 'Comida', items: [{ foodName: 'Arroz', portion: '' }], notes: '' });
    expect(diet.notes).toBe('');
  });

  it('rejects a repeated weekday', () => {
    const { content } = setup();
    const input = buildDietInput({ days: [{ weekday: 'mon', meals: [] }, { weekday: 'mon', meals: [] }] });
    expect(() => content.buildDiet(input as never)).toThrow('Ese día ya tiene menú.');
  });
});

describe('collectFoods', () => {
  it('de-duplicates by normalized name and keeps the first portion', () => {
    const { content } = setup();
    const diet = content.buildDiet(
      buildDietInput({
        days: [
          { weekday: 'mon', meals: [{ name: 'A', items: [{ foodName: 'Avena', portion: '1 taza' }, { foodName: 'avena', portion: '2 tazas' }] }] },
          { weekday: 'tue', meals: [{ name: 'B', items: [{ foodName: 'Plátano', portion: '1 pieza' }] }] },
        ],
      }) as never,
    );
    expect(collectFoods(diet)).toEqual([
      { name: 'Avena', defaultPortion: '1 taza' },
      { name: 'Plátano', defaultPortion: '1 pieza' },
    ]);
  });
});

describe('planContent.saveFoods', () => {
  it('saves the new foods once and leaves the existing ones untouched', async () => {
    const { content, library } = setup();
    await library.foodService.create({ name: 'Avena', defaultPortion: '50 g' }, TEST_ACTOR);
    await content.saveFoods(content.buildDiet(buildDietInput() as never), { planId: 'p1' });
    const foods = await Food.find().sort({ nameKey: 1 });
    expect(foods.map((food) => [food.name, food.defaultPortion])).toEqual([
      ['Avena', '50 g'],
      ['Plátano', '1 pieza'],
      ['Pollo a la plancha', '150 g'],
    ]);
  });

  it('never throws: a failure is logged with the owner id and a count only', async () => {
    const { content, library, logger } = setup();
    vi.spyOn(library.foodService, 'saveIfMissing').mockRejectedValue(new Error('Avena rota'));
    await expect(content.saveFoods(content.buildDiet(buildDietInput() as never), { templateId: 't1' })).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith({ templateId: 't1', failed: 3 }, expect.any(String));
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('Avena');
  });
});

describe('plan dates', () => {
  it('parses calendar days and rejects the ones that do not exist', () => {
    expect(parsePlanDay('2026-12-07')).toEqual(new Date('2026-12-07T00:00:00.000Z'));
    expect(() => parsePlanDay('2026-02-30')).toThrow('Revisa las fechas del plan.');
  });

  it('accepts 1 to 182 days and rejects the rest', () => {
    const start = parsePlanDay('2026-12-07');
    expect(() => assertPlanRange(start, start)).not.toThrow();
    expect(() => assertPlanRange(start, parsePlanDay('2027-06-06'))).not.toThrow();
    expect(() => assertPlanRange(start, parsePlanDay('2026-12-06'))).toThrow(
      'La fecha de fin debe ser igual o posterior a la de inicio.',
    );
    expect(() => assertPlanRange(start, parsePlanDay('2027-06-07'))).toThrow('El plan puede durar hasta 26 semanas.');
  });
});
