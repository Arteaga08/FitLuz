import { describe, expect, it } from 'vitest';
import { routineReducer, type RoutineDraft } from './routineDraft';

const squat = { exerciseId: 'e1', name: 'Sentadilla', measure: 'reps_weight' as const };
const empty: RoutineDraft = {};
const add = (state: RoutineDraft) => routineReducer(state, { type: 'addExercise', day: 'mon', exercise: squat });
const times = (state: RoutineDraft, count: number, step: (s: RoutineDraft) => RoutineDraft) =>
  Array.from({ length: count }).reduce<RoutineDraft>((current) => step(current), state);

describe('routineReducer', () => {
  it('keeps the measure of the exercise it adds', () => {
    const plank = { exerciseId: 'e2', name: 'Plancha', measure: 'time' as const };
    expect(routineReducer(empty, { type: 'addExercise', day: 'mon', exercise: plank }).mon?.exercises[0]?.measure).toBe('time');
  });

  it('sets the duration of a set', () => {
    const plank = { exerciseId: 'e2', name: 'Plancha', measure: 'time' as const };
    const state = routineReducer(empty, { type: 'addExercise', day: 'mon', exercise: plank });
    const next = routineReducer(state, { type: 'setSet', day: 'mon', exercise: 0, set: 0, changes: { durationSeconds: 45 } });
    expect(next.mon?.exercises[0]?.series[0]?.durationSeconds).toBe(45);
  });

  it('creates the day when something is written in it', () => {
    expect(add(empty).mon).toEqual({
      title: '',
      exercises: [{ ...squat, series: [{ type: 'working', reps: '', load: '', durationSeconds: null }], rest: '', notes: '' }],
    });
    expect(routineReducer(empty, { type: 'setDayTitle', day: 'tue', title: 'Pierna' }).tue?.title).toBe('Pierna');
    expect(empty).toEqual({});
  });

  it('stops at 30 exercises', () => {
    const full = times(empty, 30, add);
    expect(add(full)).toBe(full);
  });

  it('copies the last set and stops at 20', () => {
    const typed = routineReducer(add(empty), { type: 'setSet', day: 'mon', exercise: 0, set: 0, changes: { reps: '10', load: '40 kg' } });
    const addSet = (state: RoutineDraft) => routineReducer(state, { type: 'addSet', day: 'mon', exercise: 0 });
    expect(addSet(typed).mon?.exercises[0]?.series[1]).toEqual({ type: 'working', reps: '10', load: '40 kg', durationSeconds: null });
    const full = times(typed, 19, addSet);
    expect(full.mon?.exercises[0]?.series).toHaveLength(20);
    expect(addSet(full)).toBe(full);
  });

  it('keeps at least one set', () => {
    const one = add(empty);
    expect(routineReducer(one, { type: 'removeSet', day: 'mon', exercise: 0, set: 0 })).toBe(one);
  });

  it('takes a rest of 0 to 600 seconds, or none', () => {
    const rest = (state: RoutineDraft, value: string) => routineReducer(state, { type: 'setRest', day: 'mon', exercise: 0, rest: value });
    const state = rest(add(empty), '600');
    expect(state.mon?.exercises[0]?.rest).toBe('600');
    expect(rest(state, '601')).toBe(state);
    expect(rest(state, '9a')).toBe(state);
    expect(rest(state, '').mon?.exercises[0]?.rest).toBe('');
  });

  it('writes a note, removes an exercise and empties a day', () => {
    const noted = routineReducer(add(empty), { type: 'setNotes', day: 'mon', exercise: 0, notes: 'Lento' });
    expect(noted.mon?.exercises[0]?.notes).toBe('Lento');
    expect(routineReducer(noted, { type: 'removeExercise', day: 'mon', exercise: 0 }).mon?.exercises).toEqual([]);
    expect(routineReducer(noted, { type: 'clearDay', day: 'mon' })).toEqual({});
  });
});
