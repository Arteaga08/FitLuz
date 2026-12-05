import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Food } from '../../src/models/Food';
import { RoutineTemplate } from '../../src/models/RoutineTemplate';
import { createPlanContent } from '../../src/services/planContent';
import { createDietTemplateService, createRoutineTemplateService } from '../../src/services/templateService';
import { createLibraryServicesForTest } from '../helpers/libraryFixtures';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { buildDietInput, buildRoutineInput, createTestExercises } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('template_service_test');

const missingId = () => new Types.ObjectId().toString();

const setup = () => {
  const library = createLibraryServicesForTest();
  const logger = { error: vi.fn() };
  const content = createPlanContent({ exercises: library.exerciseService, foods: library.foodService, logger });
  const routine = createRoutineTemplateService({ audit: library.audit, content });
  const diet = createDietTemplateService({ audit: library.audit, content });
  return { library, logger, content, routine, diet };
};

describe('routine templates', () => {
  it('creates, reads, lists and returns the content with snapshots', async () => {
    const { routine } = setup();
    const [squat] = await createTestExercises();
    const created = await routine.create({ name: 'Fuerza', baseWeek: buildRoutineInput([squat!.id]).baseWeek } as never, TEST_ACTOR);
    expect(created).toMatchObject({ name: 'Fuerza' });
    expect(created.baseWeek[0]?.exercises[0]).toMatchObject({ exerciseId: squat!.id, nameSnapshot: 'Sentadilla' });
    expect(await routine.get(created.id)).toEqual(created);
    const listed = await routine.list({});
    expect(listed.items).toEqual([created]);
    expect(listed.meta).toMatchObject({ total: 1, page: 1 });
  });

  it('answers 409 for the same name once normalized, on create and on update', async () => {
    const { routine } = setup();
    await routine.create({ name: 'Fuerza' } as never, TEST_ACTOR);
    await expect(routine.create({ name: ' FUERZÁ ' } as never, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Ya tienes una plantilla con ese nombre.',
    });
    const other = await routine.create({ name: 'Volumen' } as never, TEST_ACTOR);
    await expect(routine.update(other.id, { name: 'fuerza' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('answers 404 for a malformed or unknown id', async () => {
    const { routine } = setup();
    for (const id of ['nope', missingId()]) {
      await expect(routine.get(id)).rejects.toMatchObject({ statusCode: 404, message: 'No encontramos esa plantilla.' });
      await expect(routine.update(id, { name: 'X' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
      await expect(routine.remove(id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    }
  });

  it('updates only what is sent and rebuilds the snapshots', async () => {
    const { routine } = setup();
    const [squat] = await createTestExercises();
    const created = await routine.create({ name: 'Fuerza', baseWeek: buildRoutineInput([squat!.id]).baseWeek } as never, TEST_ACTOR);
    const renamed = await routine.update(created.id, { name: 'Fuerza 2' }, TEST_ACTOR);
    expect(renamed).toMatchObject({ name: 'Fuerza 2', baseWeek: created.baseWeek });
    const emptied = await routine.update(created.id, { baseWeek: [] }, TEST_ACTOR);
    expect(emptied.baseWeek).toEqual([]);
    expect((await RoutineTemplate.findById(created.id))?.nameKey).toBe('fuerza 2');
  });

  it('rejects an unknown exercise and a repeated day without saving', async () => {
    const { routine } = setup();
    await expect(
      routine.create({ name: 'A', baseWeek: buildRoutineInput([missingId()]).baseWeek } as never, TEST_ACTOR),
    ).rejects.toMatchObject({ statusCode: 400, message: 'Algún ejercicio ya no existe.' });
    await expect(
      routine.create({ name: 'B', baseWeek: [{ weekday: 'mon', exercises: [] }, { weekday: 'mon', exercises: [] }] } as never, TEST_ACTOR),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(await RoutineTemplate.countDocuments()).toBe(0);
  });

  it('deletes for real', async () => {
    const { routine } = setup();
    const created = await routine.create({ name: 'Fuerza' } as never, TEST_ACTOR);
    await routine.remove(created.id, TEST_ACTOR);
    expect(await RoutineTemplate.countDocuments()).toBe(0);
  });

  it('getContent answers 400 when the template is gone or the id is malformed', async () => {
    const { routine } = setup();
    for (const id of ['nope', missingId()]) {
      await expect(routine.getContent(id)).rejects.toMatchObject({ statusCode: 400, message: 'Esa plantilla ya no existe.' });
    }
    const created = await routine.create({ name: 'Fuerza' } as never, TEST_ACTOR);
    await expect(routine.getContent(created.id)).resolves.toMatchObject({ id: created.id, baseWeek: [] });
  });

  it('searches by the accent-free name with the text escaped, and paginates', async () => {
    const { routine } = setup();
    for (const name of ['Fuerza', 'Resistencia', 'Fuerza + (cardio)']) await routine.create({ name } as never, TEST_ACTOR);
    expect((await routine.list({ search: 'fuerzá' })).items.map((item) => item.name)).toEqual(['Fuerza', 'Fuerza + (cardio)']);
    expect((await routine.list({ search: '(' })).items.map((item) => item.name)).toEqual(['Fuerza + (cardio)']);
    expect((await routine.list({ search: '.*' })).items).toEqual([]);
    const page = await routine.list({ limit: '2', page: '2' });
    expect(page.items.map((item) => item.name)).toEqual(['Resistencia']);
    expect(page.meta).toMatchObject({ total: 3, pages: 2 });
  });
});

describe('diet templates', () => {
  it('saves new foods without overwriting the portion of existing ones', async () => {
    const { diet, library } = setup();
    await library.foodService.create({ name: 'Avena', defaultPortion: '50 g' }, TEST_ACTOR);
    const created = await diet.create({ name: 'Definición', ...buildDietInput() } as never, TEST_ACTOR);
    expect(created.days[0]?.meals[0]?.items[0]).toEqual({ foodName: 'Avena', portion: '1 taza' });
    const foods = await Food.find().sort({ nameKey: 1 });
    expect(foods.map((food) => [food.name, food.defaultPortion])).toEqual([
      ['Avena', '50 g'],
      ['Plátano', '1 pieza'],
      ['Pollo a la plancha', '150 g'],
    ]);
  });

  it('keeps the response when saving a food fails, and logs counts only', async () => {
    const { diet, library, logger } = setup();
    vi.spyOn(library.foodService, 'saveIfMissing').mockRejectedValue(new Error('Avena rota'));
    const created = await diet.create({ name: 'Definición', ...buildDietInput() } as never, TEST_ACTOR);
    expect(created.name).toBe('Definición');
    expect(logger.error).toHaveBeenCalledWith({ templateId: created.id, failed: 3 }, expect.any(String));
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('Avena');
  });

  it('updates the days and the notes, and only saves foods when the days change', async () => {
    const { diet, library } = setup();
    const created = await diet.create({ name: 'Definición', ...buildDietInput() } as never, TEST_ACTOR);
    const spy = vi.spyOn(library.foodService, 'saveIfMissing');
    const noted = await diet.update(created.id, { notes: 'Mucha agua' }, TEST_ACTOR);
    expect(noted).toMatchObject({ notes: 'Mucha agua', days: created.days });
    expect(spy).not.toHaveBeenCalled();
    const changed = await diet.update(created.id, { days: [{ weekday: 'tue', meals: [{ name: 'Cena', items: [{ foodName: 'Atún' }] }] }] } as never, TEST_ACTOR);
    expect(changed.days).toHaveLength(1);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('rejects a repeated weekday', async () => {
    const { diet } = setup();
    await expect(
      diet.create({ name: 'X', days: [{ weekday: 'mon', meals: [] }, { weekday: 'mon', meals: [] }] } as never, TEST_ACTOR),
    ).rejects.toMatchObject({ statusCode: 400, message: 'Ese día ya tiene menú.' });
  });
});

describe('template audit', () => {
  it('records module plans with ids and field names, never names or content', async () => {
    const { routine, diet } = setup();
    const [squat] = await createTestExercises();
    const created = await routine.create({ name: 'Secreta', baseWeek: buildRoutineInput([squat!.id]).baseWeek } as never, TEST_ACTOR);
    await routine.update(created.id, { name: 'Secreta 2', baseWeek: [] }, TEST_ACTOR);
    await routine.remove(created.id, TEST_ACTOR);
    const dietCreated = await diet.create({ name: 'Dieta secreta', ...buildDietInput() } as never, TEST_ACTOR);
    await diet.update(dietCreated.id, { notes: 'privado' }, TEST_ACTOR);
    await diet.remove(dietCreated.id, TEST_ACTOR);
    const entries = await AuditLog.find({ module: 'plans' }).sort({ createdAt: 1, _id: 1 });
    expect(entries.map((entry) => entry.action)).toEqual([
      'routine_template.created',
      'routine_template.updated',
      'routine_template.deleted',
      'diet_template.created',
      'diet_template.updated',
      'diet_template.deleted',
    ]);
    expect(entries[1]?.after).toEqual({ fields: ['name', 'baseWeek'] });
    expect(entries[4]?.after).toEqual({ fields: ['notes'] });
    const dump = JSON.stringify(entries.map((entry) => entry.toObject()));
    for (const secret of ['Secreta', 'Dieta secreta', 'Sentadilla', 'Avena', 'privado']) expect(dump).not.toContain(secret);
  });
});
