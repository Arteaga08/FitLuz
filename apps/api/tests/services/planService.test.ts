import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Patient } from '../../src/models/Patient';
import { Plan } from '../../src/models/Plan';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { buildDietInput, buildPlanInput, buildRoutineInput, createPlanServicesForTest, createTestExercises, createTestPlan } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestPatient } from '../helpers/trackingFixtures';

useTestDatabase('plan_service_test');

const missingId = () => new Types.ObjectId().toString();

describe('planService.create', () => {
  it('creates a draft with empty content and the calendar dates', async () => {
    const { planService } = createPlanServicesForTest({ now: () => new Date('2026-12-10T18:00:00Z') });
    const patient = await createTestPatient();
    const plan = await planService.create(patient.id, buildPlanInput() as never, TEST_ACTOR);
    expect(plan).toMatchObject({
      patientId: patient.id,
      title: 'Plan de diciembre',
      startDate: '2026-12-07',
      endDate: '2026-12-20',
      status: 'draft',
      weekCount: 2,
      isExpired: false,
      copiedFromPlanId: null,
      routine: { baseWeek: [], overrides: [] },
      diet: { days: [], notes: '' },
      templateRefs: { routineTemplateId: null, dietTemplateId: null },
    });
  });

  it('copies the content of the templates and keeps the references', async () => {
    const { planService, routineTemplateService, dietTemplateService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const [squat] = await createTestExercises();
    const routine = await routineTemplateService.create({ name: 'Fuerza', baseWeek: buildRoutineInput([squat!.id]).baseWeek } as never, TEST_ACTOR);
    const diet = await dietTemplateService.create({ name: 'Definición', ...buildDietInput({ notes: 'Agua' }) } as never, TEST_ACTOR);
    const plan = await planService.create(
      patient.id,
      buildPlanInput({ routineTemplateId: routine.id, dietTemplateId: diet.id }) as never,
      TEST_ACTOR,
    );
    expect(plan.routine.baseWeek).toEqual(routine.baseWeek);
    expect(plan.diet).toEqual({ days: diet.days, notes: 'Agua' });
    expect(plan.templateRefs).toEqual({ routineTemplateId: routine.id, dietTemplateId: diet.id });
  });

  it('answers 400 when a template is gone and stores nothing', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    await expect(planService.create(patient.id, buildPlanInput({ routineTemplateId: missingId() }) as never, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 400,
      message: 'Esa plantilla ya no existe.',
    });
    expect(await Plan.countDocuments()).toBe(0);
  });

  it('answers 404 for a missing or malformed patient and creates nothing', async () => {
    const { planService } = createPlanServicesForTest();
    for (const id of [missingId(), 'nope']) {
      await expect(planService.create(id, buildPlanInput() as never, TEST_ACTOR)).rejects.toMatchObject({
        statusCode: 404,
        message: 'No encontramos a ese paciente.',
      });
    }
    expect(await Plan.countDocuments()).toBe(0);
  });

  it('removes the plan and answers 404 when the patient is deleted mid-request', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const realCreate = Plan.create.bind(Plan) as (...args: unknown[]) => Promise<unknown>;
    const spy = vi.spyOn(Plan, 'create').mockImplementation((async (...args: unknown[]) => {
      const doc = await realCreate(...args);
      await Patient.deleteOne({ _id: patient._id });
      return doc;
    }) as never);
    await expect(planService.create(patient.id, buildPlanInput() as never, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    spy.mockRestore();
    expect(await Plan.countDocuments()).toBe(0);
  });

  it('rejects an end before the start, a duration over 182 days and impossible dates', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const create = (overrides: Record<string, unknown>) => planService.create(patient.id, buildPlanInput(overrides) as never, TEST_ACTOR);
    await expect(create({ endDate: '2026-12-06' })).rejects.toMatchObject({
      statusCode: 400,
      message: 'La fecha de fin debe ser igual o posterior a la de inicio.',
    });
    await expect(create({ endDate: '2027-06-07' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(create({ startDate: '2026-02-30' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(create({ endDate: '2027-06-06' })).resolves.toMatchObject({ weekCount: 26 });
    expect(await Plan.countDocuments()).toBe(1);
  });

  it('stores the content encrypted: v1 prefix and no exercise or food names in the clear', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const [squat] = await createTestExercises();
    const created = await planService.create(patient.id, buildPlanInput() as never, TEST_ACTOR);
    await planService.update(
      created.id,
      { routine: buildRoutineInput([squat!.id]), diet: buildDietInput({ notes: 'nota privada' }) } as never,
      TEST_ACTOR,
    );
    const raw = await Plan.collection.findOne({ _id: new Types.ObjectId(created.id) });
    expect(raw?.content).toMatch(/^v1:/);
    for (const secret of ['Sentadilla', 'Avena', 'Pollo', 'nota privada', 'Pierna']) expect(JSON.stringify(raw)).not.toContain(secret);
    expect(raw?.title).toBe('Plan de diciembre');
  });
});

describe('planService.update', () => {
  it('replaces each section whole and rebuilds the snapshots', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const [squat, press] = await createTestExercises();
    const created = await planService.create(patient.id, buildPlanInput() as never, TEST_ACTOR);
    const first = await planService.update(created.id, { routine: buildRoutineInput([squat!.id, press!.id]), title: 'Nuevo' } as never, TEST_ACTOR);
    expect(first.title).toBe('Nuevo');
    expect(first.routine.baseWeek[0]?.exercises).toHaveLength(2);
    expect(first.diet.days).toEqual([]);
    const second = await planService.update(created.id, { routine: buildRoutineInput([press!.id]) } as never, TEST_ACTOR);
    expect(second.routine.baseWeek[0]?.exercises).toHaveLength(1);
    expect(await planService.get(created.id)).toEqual(second);
  });

  it('saves the new foods of the diet', async () => {
    const { planService, library } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const created = await planService.create(patient.id, buildPlanInput() as never, TEST_ACTOR);
    await planService.update(created.id, { diet: buildDietInput() } as never, TEST_ACTOR);
    const foods = await library.foodService.list({});
    expect(foods.items.map((food) => food.name).sort()).toEqual(['Avena', 'Plátano', 'Pollo a la plancha']);
  });

  it('answers 400 when new dates leave exceptions outside, and keeps the plan as it was', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const created = await planService.create(patient.id, buildPlanInput() as never, TEST_ACTOR);
    await planService.update(
      created.id,
      { routine: { baseWeek: [], overrides: [{ weekNumber: 2, weekday: 'mon', session: null }] } } as never,
      TEST_ACTOR,
    );
    await expect(planService.update(created.id, { endDate: '2026-12-13' } as never, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 400,
      message: 'Hay excepciones fuera de las nuevas fechas; quítalas primero.',
    });
    expect((await planService.get(created.id)).endDate).toBe('2026-12-20');
    await expect(
      planService.update(created.id, { routine: { baseWeek: [], overrides: [{ weekNumber: 3, weekday: 'mon', session: null }] } } as never, TEST_ACTOR),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('validates the final dates, merging the one that was not sent', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const created = await planService.create(patient.id, buildPlanInput() as never, TEST_ACTOR);
    await expect(planService.update(created.id, { startDate: '2026-12-25' } as never, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 400 });
    await expect(planService.update(created.id, { endDate: '2027-07-01' } as never, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 400 });
    await expect(planService.update(created.id, { endDate: '2026-12-27' } as never, TEST_ACTOR)).resolves.toMatchObject({ weekCount: 3 });
  });

  it('answers 409 for an archived plan and 404 for a missing one', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const archived = await createTestPlan(patient.id, { status: 'archived' });
    await expect(planService.update(archived.id, { title: 'X' }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Este plan está archivado; duplícalo para usarlo de nuevo.',
    });
    for (const id of ['nope', missingId()]) {
      await expect(planService.update(id, { title: 'X' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404, message: 'No encontramos ese plan.' });
    }
  });
});

describe('planService reads', () => {
  it('lists the history of a patient newest first without decrypting', async () => {
    const { planService, codec } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const other = await createTestPatient({ email: 'otra@example.com' });
    const old = await createTestPlan(patient.id, { title: 'Antiguo', startDate: '2026-10-01', endDate: '2026-10-07', status: 'archived' });
    const recent = await createTestPlan(patient.id, { title: 'Reciente', startDate: '2026-12-01', endDate: '2026-12-07' });
    await createTestPlan(other.id);
    const decrypt = vi.spyOn(codec, 'decrypt');
    const history = await planService.listForPatient(patient.id);
    expect(history.map((plan) => plan.id)).toEqual([recent.id, old.id]);
    expect(history[0]).toMatchObject({ title: 'Reciente', status: 'draft', weekCount: 1 });
    expect(history[0]).not.toHaveProperty('routine');
    expect(decrypt).not.toHaveBeenCalled();
  });

  it('answers 404 for the history of a missing patient', async () => {
    const { planService } = createPlanServicesForTest();
    for (const id of [missingId(), 'nope']) await expect(planService.listForPatient(id)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('marks only an active plan past its end date as expired, in the app time zone', async () => {
    const patient = await createTestPatient();
    const active = await createTestPlan(patient.id, { status: 'active', startDate: '2026-12-01', endDate: '2026-12-07' });
    const draft = await createTestPlan(patient.id, { startDate: '2026-11-01', endDate: '2026-11-07' });
    const at = (iso: string) => createPlanServicesForTest({ now: () => new Date(iso) }).planService;
    // 2026-12-08 05:00Z is still 2026-12-07 23:00 in Mexico City: the last day is not over.
    expect((await at('2026-12-08T05:00:00Z').get(active.id)).isExpired).toBe(false);
    expect((await at('2026-12-08T07:00:00Z').get(active.id)).isExpired).toBe(true);
    expect((await at('2026-12-08T07:00:00Z').get(draft.id)).isExpired).toBe(false);
  });

  it('answers 404 for a malformed or unknown plan', async () => {
    const { planService } = createPlanServicesForTest();
    for (const id of ['nope', missingId()]) await expect(planService.get(id)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('resolves the effective week with the exceptions and answers 404 outside the plan', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const created = await planService.create(patient.id, buildPlanInput() as never, TEST_ACTOR);
    await planService.update(
      created.id,
      {
        routine: {
          baseWeek: [{ weekday: 'mon', title: 'Pierna', exercises: [] }],
          overrides: [{ weekNumber: 2, weekday: 'mon', session: null }],
        },
      } as never,
      TEST_ACTOR,
    );
    const week1 = await planService.resolveWeek(created.id, 1);
    const week2 = await planService.resolveWeek(created.id, 2);
    expect(week1.days[0]).toMatchObject({ date: '2026-12-07', weekday: 'mon', session: { title: 'Pierna' }, isOverride: false });
    expect(week2.days[0]).toMatchObject({ date: '2026-12-14', session: null, isOverride: true });
    for (const n of [0, 3]) {
      await expect(planService.resolveWeek(created.id, n)).rejects.toMatchObject({ statusCode: 404, message: 'No encontramos esa semana.' });
    }
  });
});

describe('planService.remove and purgeForPatient', () => {
  it('deletes any plan for real, whatever its status', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    for (const status of ['draft', 'active', 'archived'] as const) {
      const plan = await createTestPlan(patient.id, { status });
      await planService.remove(plan.id, TEST_ACTOR);
      await expect(planService.get(plan.id)).rejects.toMatchObject({ statusCode: 404 });
    }
    await expect(planService.remove(missingId(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('purges the plans of one patient and leaves the others', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const other = await createTestPatient({ email: 'otra@example.com' });
    await createTestPlan(patient.id);
    await createTestPlan(patient.id, { status: 'active' });
    const kept = await createTestPlan(other.id);
    await planService.purgeForPatient(patient.id);
    expect((await Plan.find()).map((plan) => plan.id)).toEqual([kept.id]);
  });
});

describe('planService audit', () => {
  it('records ids and field names only, never titles, names or content', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const [squat] = await createTestExercises();
    const created = await planService.create(patient.id, buildPlanInput({ title: 'Título secreto' }) as never, TEST_ACTOR);
    await planService.update(created.id, { title: 'Otro secreto', routine: buildRoutineInput([squat!.id]), diet: buildDietInput() } as never, TEST_ACTOR);
    await planService.remove(created.id, TEST_ACTOR);
    const entries = await AuditLog.find({ module: 'plans' }).sort({ createdAt: 1, _id: 1 });
    expect(entries.map((entry) => entry.action)).toEqual(['plan.created', 'plan.updated', 'plan.deleted']);
    expect(entries[0]?.after).toEqual({ patientId: patient.id });
    expect(entries[1]?.after).toEqual({ patientId: patient.id, fields: ['title', 'routine', 'diet'] });
    expect(entries[2]?.after).toEqual({ patientId: patient.id });
    const dump = JSON.stringify(entries.map((entry) => entry.toObject()));
    for (const secret of ['secreto', 'Sentadilla', 'Avena', 'Pierna']) expect(dump).not.toContain(secret);
  });
});
