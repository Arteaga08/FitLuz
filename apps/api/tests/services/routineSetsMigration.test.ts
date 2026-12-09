import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Plan } from '../../src/models/Plan';
import { RoutineTemplate } from '../../src/models/RoutineTemplate';
import { createRoutineSetsMigration } from '../../src/services/routineSetsMigration';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { PLAN_ENCRYPTION_KEY, createPlanServicesForTest } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('routine_sets_migration_test');

const cipher = createFieldCipher(PLAN_ENCRYPTION_KEY, 'clinical');

const legacyDay = () => ({
  weekday: 'mon',
  title: 'Pierna',
  exercises: [
    {
      exerciseId: new Types.ObjectId(),
      nameSnapshot: 'Sentadilla',
      categoryNameSnapshot: 'Pierna',
      equipmentNameSnapshot: 'Barra',
      sets: 2,
      reps: '10',
      load: '40 kg',
      rest: '1 min',
      notes: '',
    },
  ],
});

const SET = { type: 'working', reps: '10', load: '40 kg' };

const seedTemplate = async (name = 'Fuerza') => {
  const _id = new Types.ObjectId();
  await RoutineTemplate.collection.insertOne({ _id, name, nameKey: name.toLowerCase(), baseWeek: [legacyDay()] });
  return _id.toString();
};

const seedPlan = async (content?: string) => {
  const _id = new Types.ObjectId();
  const plain = {
    routine: { baseWeek: [legacyDay()], overrides: [{ weekNumber: 2, weekday: 'mon', session: null }] },
    diet: { days: [], notes: 'Sin azúcar' },
  };
  await Plan.create({
    _id,
    patientId: new Types.ObjectId(),
    title: 'Plan',
    startDate: new Date('2026-12-07T00:00:00Z'),
    endDate: new Date('2026-12-20T00:00:00Z'),
    content: content ?? cipher.encrypt(JSON.stringify(plain), `plan:${_id.toString()}:content`),
  });
  return _id.toString();
};

const setup = () => {
  const { audit, codec, logger, routineTemplateService } = createPlanServicesForTest();
  const migration = createRoutineSetsMigration({ cipher, audit, logger });
  const readPlan = async (id: string) => codec.decrypt(id, (await Plan.findById(id).lean())!.content);
  return { migration, logger, readPlan, routineTemplateService };
};

describe('routineSetsMigration', () => {
  it('converts templates and plans so the services read them', async () => {
    const { migration, readPlan, routineTemplateService } = setup();
    const templateId = await seedTemplate();
    const planId = await seedPlan();
    const before = await Plan.findById(planId).lean();

    expect(await migration.run()).toEqual({ templates: 1, plans: 1, skipped: 0, failed: 0 });

    const template = await routineTemplateService.get(templateId);
    expect(template.baseWeek[0]?.exercises[0]).toMatchObject({ series: [SET, SET], rest: 60 });
    const stored = await RoutineTemplate.collection.findOne({ _id: new Types.ObjectId(templateId) });
    expect(stored?.baseWeek[0].exercises[0]).not.toHaveProperty('sets');
    expect(stored?.baseWeek[0].exercises[0].exerciseId).toBeInstanceOf(Types.ObjectId);
    const content = await readPlan(planId);
    expect(content.routine.baseWeek[0]?.exercises[0]).toMatchObject({ series: [SET, SET], rest: 60 });
    expect(content.diet.notes).toBe('Sin azúcar');
    // The plan was not edited by her, so its date of change stays.
    expect((await Plan.findById(planId).lean())?.updatedAt).toEqual(before?.updatedAt);
  });

  it('changes nothing when run again', async () => {
    const { migration } = setup();
    await seedTemplate();
    await seedPlan();
    await migration.run();
    const stored = (await Plan.findOne().lean())?.content;

    expect(await migration.run()).toEqual({ templates: 0, plans: 0, skipped: 2, failed: 0 });
    expect((await Plan.findOne().lean())?.content).toBe(stored);
  });

  it('counts a plan it cannot open and goes on with the others', async () => {
    const { migration, logger } = setup();
    const broken = await seedPlan('v1:aa:bb:cc');
    await seedPlan();

    expect(await migration.run()).toEqual({ templates: 0, plans: 1, skipped: 0, failed: 1 });
    expect(logger.error).toHaveBeenCalledWith({ planId: broken }, expect.any(String));
    expect((await Plan.findById(broken).lean())?.content).toBe('v1:aa:bb:cc');
  });

  it('does not overwrite a plan that changed while it was being converted', async () => {
    const { migration, readPlan } = setup();
    const planId = await seedPlan();
    const edited = cipher.encrypt(
      JSON.stringify({ routine: { baseWeek: [], overrides: [] }, diet: { days: [], notes: 'editado' } }),
      `plan:${planId}:content`,
    );
    const original = Plan.updateOne.bind(Plan);
    const spy = vi.spyOn(Plan, 'updateOne').mockImplementationOnce(((...args: Parameters<typeof original>) =>
      Plan.collection.updateOne({ _id: new Types.ObjectId(planId) }, { $set: { content: edited } }).then(() => original(...args))) as never);

    expect(await migration.run()).toEqual({ templates: 0, plans: 0, skipped: 0, failed: 1 });
    spy.mockRestore();
    expect((await readPlan(planId)).diet.notes).toBe('editado');
  });

  it('leaves one audit entry with the counts only', async () => {
    const { migration } = setup();
    await seedPlan();
    await migration.run();

    const entries = await AuditLog.find({ action: 'migration.routine_sets' }).lean();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ actorType: 'system', module: 'plans', after: { templates: 0, plans: 1, skipped: 0, failed: 0 } });
  });
});
