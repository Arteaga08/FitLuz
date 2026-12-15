import type { OwnerRoutineDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { emptyRoutine, routineFormReducer, toRoutineBody, toRoutineForm, validateRoutine } from './routineForm';

const EX = 'a'.repeat(24);
const picked = { exerciseId: EX, name: 'Sentadilla', measure: 'reps_weight' as const };

describe('routineForm', () => {
  it('keeps the weekdays in the order of the week, once each', () => {
    let state = emptyRoutine();
    for (const day of ['thu', 'mon', 'thu', 'sun'] as const) state = routineFormReducer(state, { type: 'toggleWeekday', day });
    expect(state.weekdays).toEqual(['mon', 'sun']);
  });

  it('adds an exercise with one set, and edits its sets and rest', () => {
    let state = routineFormReducer(emptyRoutine(), { type: 'addExercise', exercise: picked });
    state = routineFormReducer(state, { type: 'addSet', exercise: 0 });
    state = routineFormReducer(state, { type: 'setSet', exercise: 0, set: 1, changes: { type: 'warmup', reps: '12', load: '20' } });
    state = routineFormReducer(state, { type: 'setRest', exercise: 0, rest: '90' });
    expect(state.exercises[0]?.series).toHaveLength(2);
    expect(state.exercises[0]?.series[1]).toMatchObject({ type: 'warmup', reps: '12', load: '20' });
    expect(state.exercises[0]?.rest).toBe('90');
    state = routineFormReducer(state, { type: 'removeExercise', exercise: 0 });
    expect(state.exercises).toEqual([]);
  });

  it('returns the same state when an action changes nothing', () => {
    const state = routineFormReducer(emptyRoutine(), { type: 'addExercise', exercise: picked });
    expect(routineFormReducer(state, { type: 'setRest', exercise: 0, rest: 'abc' })).toBe(state);
    expect(routineFormReducer(state, { type: 'removeSet', exercise: 0, set: 0 })).toBe(state);
  });

  it('asks for a name and an exercise before sending', () => {
    expect(validateRoutine(emptyRoutine())).toBe('Ponle un nombre a la rutina.');
    expect(validateRoutine({ ...emptyRoutine(), name: '  Pierna ' })).toBe('Agrega al menos un ejercicio.');
    const withExercise = routineFormReducer({ ...emptyRoutine(), name: 'Pierna' }, { type: 'addExercise', exercise: picked });
    expect(validateRoutine(withExercise)).toBeNull();
  });

  it('sends the name trimmed, the rest as a number and only the ids of the exercises', () => {
    let state = routineFormReducer({ ...emptyRoutine(), name: '  Pierna ' }, { type: 'addExercise', exercise: picked });
    state = routineFormReducer(state, { type: 'toggleWeekday', day: 'tue' });
    state = routineFormReducer(state, { type: 'setRest', exercise: 0, rest: '60' });
    const body = toRoutineBody(state);
    expect(body).toEqual({
      name: 'Pierna',
      weekdays: ['tue'],
      exercises: [{ exerciseId: EX, series: [{ type: 'working', reps: '', load: '', durationSeconds: null }], rest: 60, notes: '' }],
    });
    expect(toRoutineBody(routineFormReducer(state, { type: 'setRest', exercise: 0, rest: '' })).exercises[0]?.rest).toBeNull();
  });

  it('opens a routine of hers to edit and gives it back unchanged', () => {
    const routine: OwnerRoutineDto = {
      id: 'r'.repeat(24),
      name: 'Brazo',
      weekdays: ['tue', 'thu'],
      updatedAt: '2026-12-01T00:00:00.000Z',
      exercises: [
        {
          exerciseId: EX,
          nameSnapshot: 'Curl',
          categoryNameSnapshot: 'Brazo',
          equipmentNameSnapshot: 'Mancuerna',
          measure: 'reps_weight',
          rest: null,
          notes: 'Sin impulso',
          series: [{ type: 'working', reps: '10', load: '12', durationSeconds: null }],
        },
      ],
    };
    const body = toRoutineBody(toRoutineForm(routine));
    expect(body).toEqual({ name: 'Brazo', weekdays: ['tue', 'thu'], exercises: [{ exerciseId: EX, series: routine.exercises[0]?.series, rest: null, notes: 'Sin impulso' }] });
  });
});
