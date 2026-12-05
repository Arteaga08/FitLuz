import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Plan } from '../../src/models/Plan';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { buildDietInput, buildPlanInput, buildRoutineInput, createPlanServicesForTest, createTestExercises, createTestPlan } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestPatient } from '../helpers/trackingFixtures';

useTestDatabase('plan_lifecycle_test');

const missingId = () => new Types.ObjectId().toString();
const statusOf = async (id: string) => (await Plan.findById(id))?.status;
const lifecycleAudit = () => AuditLog.find({ module: 'plans' }).sort({ createdAt: 1, _id: 1 });

describe('planLifecycle.activate', () => {
  it('activates a draft and archives the previous active plan, auditing it', async () => {
    const { planLifecycle } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const previous = await createTestPlan(patient.id, { status: 'active', startDate: '2026-11-01', endDate: '2026-11-07' });
    const draft = await createTestPlan(patient.id);
    const activated = await planLifecycle.activate(draft.id, TEST_ACTOR);
    expect(activated).toMatchObject({ id: draft.id, status: 'active' });
    expect(await statusOf(previous.id)).toBe('archived');
    const [entry] = await lifecycleAudit();
    expect(entry).toMatchObject({ action: 'plan.activated', targetId: draft.id });
    expect(entry?.after).toEqual({ patientId: patient.id, archivedPlanId: previous.id });
  });

  it('activates without an archivedPlanId when there was no active plan, and leaves other patients alone', async () => {
    const { planLifecycle } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const other = await createTestPatient({ email: 'otra@example.com' });
    const othersActive = await createTestPlan(other.id, { status: 'active' });
    const draft = await createTestPlan(patient.id);
    await planLifecycle.activate(draft.id, TEST_ACTOR);
    expect(await statusOf(othersActive.id)).toBe('active');
    const [entry] = await lifecycleAudit();
    expect(entry?.after).toEqual({ patientId: patient.id });
  });

  it('answers 409 for an active or archived plan and 404 for a missing one', async () => {
    const { planLifecycle } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const archived = await createTestPlan(patient.id, { status: 'archived' });
    const active = await createTestPlan(patient.id, { status: 'active' });
    for (const id of [archived.id, active.id]) {
      await expect(planLifecycle.activate(id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409, message: 'Solo se puede activar un borrador.' });
    }
    for (const id of ['nope', missingId()]) await expect(planLifecycle.activate(id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('puts the previous plan back when the activation fails by a duplicate key', async () => {
    const { planLifecycle } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const previous = await createTestPlan(patient.id, { status: 'active', startDate: '2026-11-01', endDate: '2026-11-07' });
    const draft = await createTestPlan(patient.id);
    const real = Plan.findOneAndUpdate.bind(Plan) as (...args: unknown[]) => unknown;
    let calls = 0;
    const spy = vi.spyOn(Plan, 'findOneAndUpdate').mockImplementation(((...args: unknown[]) => {
      calls += 1;
      return calls === 1 ? real(...args) : Promise.reject(Object.assign(new Error('E11000'), { code: 11000 }));
    }) as never);
    await expect(planLifecycle.activate(draft.id, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Otro plan se activó al mismo tiempo; intenta de nuevo.',
    });
    spy.mockRestore();
    expect(await statusOf(previous.id)).toBe('active');
    expect(await statusOf(draft.id)).toBe('draft');
    expect(await AuditLog.countDocuments({ module: 'plans' })).toBe(0);
  });

  it('keeps one active plan when another request takes the slot between the two steps', async () => {
    const { planLifecycle } = createPlanServicesForTest();
    const patient = await createTestPatient();
    await createTestPlan(patient.id, { status: 'active', startDate: '2026-11-01', endDate: '2026-11-07' });
    const draft = await createTestPlan(patient.id);
    const racer = await createTestPlan(patient.id, { startDate: '2026-12-01', endDate: '2026-12-02' });
    const real = Plan.findOneAndUpdate.bind(Plan) as (...args: unknown[]) => Promise<unknown>;
    let calls = 0;
    const spy = vi.spyOn(Plan, 'findOneAndUpdate').mockImplementation((async (...args: unknown[]) => {
      calls += 1;
      const result = await real(...args);
      if (calls === 1) await Plan.collection.updateOne({ _id: racer._id }, { $set: { status: 'active' } });
      return result;
    }) as never);
    await expect(planLifecycle.activate(draft.id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
    spy.mockRestore();
    expect(await statusOf(racer.id)).toBe('active');
    expect(await statusOf(draft.id)).toBe('draft');
    expect(await Plan.countDocuments({ patientId: patient.id, status: 'active' })).toBe(1);
  });
});

describe('planLifecycle.archive', () => {
  it('archives a draft or an active plan and audits it', async () => {
    const { planLifecycle } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const draft = await createTestPlan(patient.id);
    const active = await createTestPlan(patient.id, { status: 'active' });
    expect(await planLifecycle.archive(draft.id, TEST_ACTOR)).toMatchObject({ status: 'archived' });
    expect(await planLifecycle.archive(active.id, TEST_ACTOR)).toMatchObject({ status: 'archived' });
    expect((await lifecycleAudit()).map((entry) => entry.action)).toEqual(['plan.archived', 'plan.archived']);
  });

  it('answers 409 for an archived plan and 404 for a missing one', async () => {
    const { planLifecycle } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const archived = await createTestPlan(patient.id, { status: 'archived' });
    await expect(planLifecycle.archive(archived.id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
    await expect(planLifecycle.archive(missingId(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('plans and templates are independent copies', () => {
  it('a plan created from templates does not change when they are edited or deleted, and the other way round', async () => {
    const { planService, routineTemplateService, dietTemplateService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const [squat, press] = await createTestExercises();
    const routine = await routineTemplateService.create({ name: 'Fuerza', baseWeek: buildRoutineInput([squat!.id]).baseWeek } as never, TEST_ACTOR);
    const diet = await dietTemplateService.create({ name: 'Definición', ...buildDietInput({ notes: 'Agua' }) } as never, TEST_ACTOR);
    const plan = await planService.create(patient.id, buildPlanInput({ routineTemplateId: routine.id, dietTemplateId: diet.id }) as never, TEST_ACTOR);

    await routineTemplateService.update(routine.id, { baseWeek: buildRoutineInput([press!.id]).baseWeek } as never, TEST_ACTOR);
    await dietTemplateService.update(diet.id, { notes: 'Otra nota', days: [] }, TEST_ACTOR);
    expect(await planService.get(plan.id)).toEqual(plan);
    await routineTemplateService.remove(routine.id, TEST_ACTOR);
    await dietTemplateService.remove(diet.id, TEST_ACTOR);
    expect(await planService.get(plan.id)).toEqual(plan);

    const other = await routineTemplateService.create({ name: 'Otra', baseWeek: buildRoutineInput([squat!.id]).baseWeek } as never, TEST_ACTOR);
    const fromTemplate = await planService.create(patient.id, buildPlanInput({ routineTemplateId: other.id }) as never, TEST_ACTOR);
    await planService.update(fromTemplate.id, { routine: { baseWeek: [], overrides: [] } } as never, TEST_ACTOR);
    expect(await routineTemplateService.get(other.id)).toEqual(other);
  });
});

describe('planLifecycle.duplicate', () => {
  const setup = async () => {
    const services = createPlanServicesForTest();
    const patient = await createTestPatient();
    const [squat] = await createTestExercises();
    const source = await services.planService.create(patient.id, buildPlanInput({ title: 'Original' }) as never, TEST_ACTOR);
    const routine = {
      baseWeek: buildRoutineInput([squat!.id]).baseWeek,
      overrides: [{ weekNumber: 2, weekday: 'mon', session: null }],
    };
    const edited = await services.planService.update(source.id, { routine, diet: buildDietInput({ notes: 'Agua' }) } as never, TEST_ACTOR);
    return { ...services, patient, source: edited };
  };

  it('copies the base week and the diet into a new draft without exceptions', async () => {
    const { planLifecycle, source, patient } = await setup();
    const copy = await planLifecycle.duplicate(
      source.id,
      { startDate: '2027-01-04', endDate: '2027-01-10' } as never,
      TEST_ACTOR,
    );
    expect(copy).toMatchObject({
      id: expect.not.stringMatching(source.id),
      patientId: patient.id,
      title: 'Original',
      status: 'draft',
      startDate: '2027-01-04',
      endDate: '2027-01-10',
      copiedFromPlanId: source.id,
      weekCount: 1,
    });
    expect(copy.routine.baseWeek).toEqual(source.routine.baseWeek);
    expect(copy.routine.overrides).toEqual([]);
    expect(copy.diet).toEqual(source.diet);
    const entry = (await lifecycleAudit()).at(-1);
    expect(entry).toMatchObject({ action: 'plan.duplicated', targetId: copy.id });
    expect(entry?.after).toEqual({ patientId: patient.id, sourcePlanId: source.id });
  });

  it('uses the title when given, and works on an archived plan', async () => {
    const { planLifecycle, source } = await setup();
    await planLifecycle.archive(source.id, TEST_ACTOR);
    const copy = await planLifecycle.duplicate(source.id, { startDate: '2027-01-04', endDate: '2027-01-10', title: 'Enero' } as never, TEST_ACTOR);
    expect(copy).toMatchObject({ title: 'Enero', status: 'draft' });
  });

  it('keeps the original and the copy independent', async () => {
    const { planLifecycle, planService, source } = await setup();
    const copy = await planLifecycle.duplicate(source.id, { startDate: '2027-01-04', endDate: '2027-01-17' } as never, TEST_ACTOR);
    await planService.update(copy.id, { diet: { days: [], notes: '' } } as never, TEST_ACTOR);
    expect(await planService.get(source.id)).toEqual(source);
    await planService.update(source.id, { routine: { baseWeek: [], overrides: [] } } as never, TEST_ACTOR);
    expect((await planService.get(copy.id)).routine.baseWeek).toEqual(source.routine.baseWeek);
  });

  it('validates the new dates, and answers 404 for a missing plan', async () => {
    const { planLifecycle, source } = await setup();
    await expect(planLifecycle.duplicate(source.id, { startDate: '2027-01-10', endDate: '2027-01-04' } as never, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 400 });
    await expect(planLifecycle.duplicate(missingId(), { startDate: '2027-01-04', endDate: '2027-01-10' } as never, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    expect(await Plan.countDocuments()).toBe(1);
  });
});

describe('planLifecycle.applyTemplate', () => {
  const setup = async () => {
    const services = createPlanServicesForTest();
    const patient = await createTestPatient();
    const [squat, press] = await createTestExercises();
    const routineTemplate = await services.routineTemplateService.create({ name: 'Fuerza', baseWeek: buildRoutineInput([press!.id]).baseWeek } as never, TEST_ACTOR);
    const dietTemplate = await services.dietTemplateService.create({ name: 'Definición', ...buildDietInput({ notes: 'De plantilla' }) } as never, TEST_ACTOR);
    const plan = await services.planService.create(patient.id, buildPlanInput() as never, TEST_ACTOR);
    await services.planService.update(
      plan.id,
      {
        routine: { baseWeek: buildRoutineInput([squat!.id]).baseWeek, overrides: [{ weekNumber: 1, weekday: 'tue', session: null }] },
        diet: { days: [{ weekday: 'sun', meals: [] }], notes: 'Propia' },
      } as never,
      TEST_ACTOR,
    );
    return { ...services, patient, plan, routineTemplate, dietTemplate };
  };

  it('replaces the base week, clears the exceptions and keeps the diet', async () => {
    const { planLifecycle, plan, routineTemplate } = await setup();
    const applied = await planLifecycle.applyTemplate(plan.id, { kind: 'routine', templateId: routineTemplate.id }, TEST_ACTOR);
    expect(applied.routine).toEqual({ baseWeek: routineTemplate.baseWeek, overrides: [] });
    expect(applied.diet).toEqual({ days: [{ weekday: 'sun', meals: [] }], notes: 'Propia' });
    expect(applied.templateRefs).toEqual({ routineTemplateId: routineTemplate.id, dietTemplateId: null });
  });

  it('replaces the diet days and notes and keeps the routine', async () => {
    const { planLifecycle, plan, dietTemplate } = await setup();
    const applied = await planLifecycle.applyTemplate(plan.id, { kind: 'diet', templateId: dietTemplate.id }, TEST_ACTOR);
    expect(applied.diet).toEqual({ days: dietTemplate.days, notes: 'De plantilla' });
    expect(applied.routine.overrides).toHaveLength(1);
    expect(applied.templateRefs.dietTemplateId).toBe(dietTemplate.id);
  });

  it('stores the copy: deleting the template afterwards changes nothing, and the answer persists', async () => {
    const { planLifecycle, planService, routineTemplateService, plan, routineTemplate } = await setup();
    const applied = await planLifecycle.applyTemplate(plan.id, { kind: 'routine', templateId: routineTemplate.id }, TEST_ACTOR);
    await routineTemplateService.remove(routineTemplate.id, TEST_ACTOR);
    expect(await planService.get(plan.id)).toEqual(applied);
  });

  it('answers 409 for an archived plan, 400 for a gone template and 404 for a missing plan', async () => {
    const { planLifecycle, plan, routineTemplate, patient } = await setup();
    const archived = await createTestPlan(patient.id, { status: 'archived' });
    await expect(planLifecycle.applyTemplate(archived.id, { kind: 'routine', templateId: routineTemplate.id }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
    await expect(planLifecycle.applyTemplate(plan.id, { kind: 'routine', templateId: missingId() }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 400,
      message: 'Esa plantilla ya no existe.',
    });
    await expect(planLifecycle.applyTemplate(missingId(), { kind: 'diet', templateId: routineTemplate.id }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('audits the kind and the template id only', async () => {
    const { planLifecycle, plan, dietTemplate } = await setup();
    await planLifecycle.applyTemplate(plan.id, { kind: 'diet', templateId: dietTemplate.id }, TEST_ACTOR);
    const entry = (await lifecycleAudit()).at(-1);
    expect(entry).toMatchObject({ action: 'plan.template_applied', targetId: plan.id });
    expect(entry?.after).toEqual({ kind: 'diet', templateId: dietTemplate.id });
  });
});
