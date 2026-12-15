import type { DietTemplateDto, RoutineTemplateDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import {
  dietSummary,
  emptyRoutineTemplate,
  routineSummary,
  toDietTemplateBody,
  toDietTemplateDraft,
  toRoutineTemplateBody,
  toRoutineTemplateDraft,
} from './templateDraft';

const squat = {
  exerciseId: 'e1',
  nameSnapshot: 'Sentadilla',
  categoryNameSnapshot: 'Piernas',
  equipmentNameSnapshot: 'Barra',
  measure: 'reps_weight' as const,
  series: [{ type: 'working' as const, reps: '10', load: '20 kg', durationSeconds: null }],
  rest: 90,
  notes: '',
};

const routine: RoutineTemplateDto = {
  id: 't1',
  name: 'Fuerza',
  baseWeek: [
    { weekday: 'mon', title: 'Pierna', exercises: [squat, squat] },
    { weekday: 'thu', title: 'Empuje', exercises: [squat] },
  ],
};

const diet: DietTemplateDto = {
  id: 't2',
  name: 'Definición',
  notes: 'Mucha agua',
  days: [{ weekday: 'mon', meals: [{ name: 'Desayuno', items: [{ foodName: 'Avena', portion: '1 taza' }], notes: '' }] }],
};

describe('routine template', () => {
  it('goes to the editor and back as the same week', () => {
    const body = toRoutineTemplateBody(toRoutineTemplateDraft(routine));
    expect(body.name).toBe('Fuerza');
    expect(body.baseWeek.map((day) => [day.weekday, day.title, day.exercises.length])).toEqual([
      ['mon', 'Pierna', 2],
      ['thu', 'Empuje', 1],
    ]);
    // The server copies the names again: only the id goes.
    expect(body.baseWeek[0]!.exercises[0]).toEqual({ exerciseId: 'e1', series: squat.series, rest: 90, notes: '' });
  });

  it('trims the name and leaves out days with nothing written', () => {
    const draft = { name: '  Base  ', routine: { mon: { title: '', exercises: [] } } };
    expect(toRoutineTemplateBody(draft)).toEqual({ name: 'Base', baseWeek: [] });
    expect(toRoutineTemplateBody(emptyRoutineTemplate())).toEqual({ name: '', baseWeek: [] });
  });

  it('counts days and exercises', () => {
    expect(routineSummary(routine)).toEqual({ days: 2, things: 3 });
  });
});

describe('diet template', () => {
  it('goes to the editor and back with its notes', () => {
    expect(toDietTemplateBody(toDietTemplateDraft(diet))).toEqual({ name: 'Definición', days: diet.days, notes: 'Mucha agua' });
  });

  it('counts days and meals', () => {
    expect(dietSummary(diet)).toEqual({ days: 1, things: 1 });
  });
});
