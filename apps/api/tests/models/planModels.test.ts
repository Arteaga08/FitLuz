import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { DietTemplate } from '../../src/models/DietTemplate';
import { Plan } from '../../src/models/Plan';
import { RoutineTemplate } from '../../src/models/RoutineTemplate';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('plan_models_test');

const buildPlan = (overrides: Record<string, unknown> = {}) => ({
  patientId: new Types.ObjectId(),
  title: 'Plan de diciembre',
  startDate: new Date('2026-12-07T00:00:00Z'),
  endDate: new Date('2026-12-20T00:00:00Z'),
  content: 'v1:aa:bb:cc',
  ...overrides,
});

const templateWith = (exercise: Record<string, unknown>) => ({
  name: `Plantilla ${new Types.ObjectId().toString()}`,
  baseWeek: [
    {
      weekday: 'mon',
      exercises: [
        { exerciseId: new Types.ObjectId(), nameSnapshot: 'Sentadilla', categoryNameSnapshot: 'Pierna', equipmentNameSnapshot: 'Barra', ...exercise },
      ],
    },
  ],
});

describe('routine exercise of a template', () => {
  it('keeps its sets and leaves the rest unsaid by default', async () => {
    const template = await RoutineTemplate.create(templateWith({ series: [{ type: 'drop', reps: '12', load: '20 kg' }] }));
    const stored = template.toObject().baseWeek[0]!.exercises[0]!;
    expect(stored.series).toEqual([{ type: 'drop', reps: '12', load: '20 kg', durationSeconds: null }]);
    expect(stored.rest).toBeNull();
  });

  it('rejects an unknown set type and a rest out of range', async () => {
    await expect(RoutineTemplate.create(templateWith({ series: [{ type: 'superset' }] }))).rejects.toThrow();
    await expect(RoutineTemplate.create(templateWith({ series: [{ type: 'working' }], rest: 601 }))).rejects.toThrow();
  });
});

describe('Plan model', () => {
  it('defaults to a draft with no references', async () => {
    const plan = await Plan.create(buildPlan());
    expect(plan.status).toBe('draft');
    expect(plan.copiedFromPlanId).toBeNull();
    expect(plan.templateRefs.routineTemplateId).toBeNull();
    expect(plan.templateRefs.dietTemplateId).toBeNull();
  });

  it('only accepts an encrypted content payload', async () => {
    await expect(Plan.create(buildPlan({ content: '{"routine":{}}' }))).rejects.toThrow();
    await expect(Plan.create(buildPlan({ content: undefined }))).rejects.toThrow();
  });

  it('rejects an unknown status', async () => {
    await expect(Plan.create(buildPlan({ status: 'paused' }))).rejects.toThrow();
  });

  it('allows only one active plan per patient', async () => {
    const patientId = new Types.ObjectId();
    await Plan.create(buildPlan({ patientId, status: 'active' }));
    await expect(Plan.create(buildPlan({ patientId, status: 'active' }))).rejects.toMatchObject({ code: 11000 });
  });

  it('allows many drafts and archived plans for the same patient', async () => {
    const patientId = new Types.ObjectId();
    await Plan.create(buildPlan({ patientId, status: 'active' }));
    await Plan.create(buildPlan({ patientId }));
    await Plan.create(buildPlan({ patientId }));
    await Plan.create(buildPlan({ patientId, status: 'archived' }));
    await Plan.create(buildPlan({ patientId, status: 'archived' }));
    expect(await Plan.countDocuments({ patientId })).toBe(5);
  });

  it('allows an active plan for each of two patients', async () => {
    await Plan.create(buildPlan({ status: 'active' }));
    await expect(Plan.create(buildPlan({ status: 'active' }))).resolves.toBeDefined();
  });
});

describe.each([
  ['RoutineTemplate', RoutineTemplate],
  ['DietTemplate', DietTemplate],
] as const)('%s model', (_label, Model) => {
  // Both models share the same name rules; one call signature keeps the union from confusing the types.
  const Template = Model as typeof RoutineTemplate;

  it('derives a normalized key and starts empty', async () => {
    const template = await Template.create({ name: '  Fuerza Básica ' });
    expect(template.name).toBe('Fuerza Básica');
    expect(template.nameKey).toBe('fuerza basica');
  });

  it('rejects names that differ only by case or accents', async () => {
    await Template.create({ name: 'Definición' });
    await expect(Template.create({ name: 'DEFINICION' })).rejects.toMatchObject({ code: 11000 });
  });
});

describe('template content', () => {
  it('stores the routine week and the diet menu as plain documents', async () => {
    const routine = await RoutineTemplate.create({
      name: 'A',
      baseWeek: [{ weekday: 'mon', title: 'Pierna', exercises: [] }],
    });
    const diet = await DietTemplate.create({
      name: 'B',
      days: [{ weekday: 'mon', meals: [{ name: 'Desayuno', items: [{ foodName: 'Avena', portion: '1 taza' }] }] }],
      notes: 'Sin azúcar',
    });
    expect(routine.baseWeek[0]?.title).toBe('Pierna');
    expect(diet.days[0]?.meals[0]?.items[0]?.foodName).toBe('Avena');
    expect(diet.days[0]?.meals[0]?.notes).toBe('');
  });
});
