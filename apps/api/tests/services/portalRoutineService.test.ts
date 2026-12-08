import { describe, expect, it } from 'vitest';
import { Plan } from '../../src/models/Plan';
import { createPortalRoutineService } from '../../src/services/portalRoutineService';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { buildDietInput, buildPlanInput, buildRoutineInput, createPlanServicesForTest, createTestExercises } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestPatient } from '../helpers/trackingFixtures';

useTestDatabase('portal_routine_service_test');

// Plan from 2026-12-07 to 2026-12-20: two weeks.
const build = async (today = '2026-12-16T18:00:00Z') => {
  const { planService } = createPlanServicesForTest();
  const routine = createPortalRoutineService({ plans: planService, now: () => new Date(today) });
  const patient = await createTestPatient();
  const seedPlan = async (status = 'active') => {
    const [squat] = await createTestExercises();
    const plan = await planService.create(patient.id, buildPlanInput() as never, TEST_ACTOR);
    await planService.update(plan.id, { routine: buildRoutineInput([squat!.id]), diet: buildDietInput() } as never, TEST_ACTOR);
    await Plan.updateOne({ _id: plan.id }, { $set: { status } });
  };
  return { routine, patient, seedPlan };
};

describe('portalRoutineService.getWeek', () => {
  it('returns the week of today by default, with the routine and nothing of the diet', async () => {
    const { routine, patient, seedPlan } = await build();
    await seedPlan();
    const result = await routine.getWeek(patient.id);
    expect(result).toMatchObject({ today: '2026-12-16', weekCount: 2, week: { weekNumber: 2 } });
    expect(result.week.days[0]?.session?.title).toBe('Pierna');
    expect(JSON.stringify(result)).not.toContain('Avena');
  });

  it.each([
    ['2026-12-01T18:00:00Z', 1],
    ['2027-01-15T18:00:00Z', 2],
  ])('clamps %s to a week of the plan', async (today, weekNumber) => {
    const { routine, patient, seedPlan } = await build(today);
    await seedPlan();
    expect((await routine.getWeek(patient.id)).week.weekNumber).toBe(weekNumber);
  });

  it('returns the week asked for and 404 outside the plan', async () => {
    const { routine, patient, seedPlan } = await build();
    await seedPlan();
    expect((await routine.getWeek(patient.id, 1)).week.weekNumber).toBe(1);
    await expect(routine.getWeek(patient.id, 3)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('answers 404 without an active plan', async () => {
    const { routine, patient, seedPlan } = await build();
    await seedPlan('draft');
    await expect(routine.getWeek(patient.id)).rejects.toMatchObject({ statusCode: 404 });
  });
});
