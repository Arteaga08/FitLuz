import { describe, expect, it } from 'vitest';
import { parseRestSeconds, upgradeRoutine } from '../../src/services/legacyRoutine';

const legacy = (overrides: Record<string, unknown> = {}) => ({
  exerciseId: 'e1',
  nameSnapshot: 'Sentadilla',
  categoryNameSnapshot: 'Pierna',
  equipmentNameSnapshot: 'Barra',
  sets: 3,
  reps: '8-12',
  load: '40 kg',
  rest: '90 s',
  notes: 'Espalda recta',
  ...overrides,
});

const upgraded = (overrides: Record<string, unknown> = {}) => {
  const { baseWeek } = upgradeRoutine({ baseWeek: [{ weekday: 'mon', title: '', exercises: [legacy(overrides)] }] });
  return (baseWeek as Array<{ exercises: Array<Record<string, unknown>> }>)[0]!.exercises[0]!;
};

describe('parseRestSeconds', () => {
  it.each([
    ['0', 0],
    ['60', 60],
    ['60 s', 60],
    ['60s', 60],
    ['60 seg.', 60],
    ['90 segundos', 90],
    ['1 min', 60],
    ['1.5 min', 90],
    ['1,5 min', 90],
    ['1.1 min', 66],
    ['2.2 min', 132],
    ['1.333 min', 80],
    ['2 minutos', 120],
    ['1 min 30 s', 90],
    ['1:30', 90],
    ['1\'30"', 90],
    ['1’30”', 90],
    ["90''", 90],
    ["2'", 120],
    ['10 min', 600],
  ])('reads "%s" as %i seconds', (text, seconds) => {
    expect(parseRestSeconds(text)).toBe(seconds);
  });

  // A bare 1 to 9 more likely means minutes, so it is not guessed.
  it.each(['', '2', '60-90 s', 'lo necesario', '11 min', '601', '1:75'])('does not guess "%s"', (text) => {
    expect(parseRestSeconds(text)).toBeNull();
  });
});

describe('upgradeRoutine', () => {
  it('turns the number of sets into that many working sets', () => {
    const set = { type: 'working', reps: '8-12', load: '40 kg' };
    expect(upgraded()).toEqual({
      exerciseId: 'e1',
      nameSnapshot: 'Sentadilla',
      categoryNameSnapshot: 'Pierna',
      equipmentNameSnapshot: 'Barra',
      series: [set, set, set],
      rest: 90,
      notes: 'Espalda recta',
    });
  });

  it('keeps in the note a rest it cannot read', () => {
    expect(upgraded({ rest: '60-90 s' })).toMatchObject({ rest: null, notes: 'Espalda recta · Descanso: 60-90 s' });
    expect(upgraded({ rest: '60-90 s', notes: '' })).toMatchObject({ notes: 'Descanso: 60-90 s' });
    expect(upgraded({ rest: '' })).toMatchObject({ rest: null, notes: 'Espalda recta' });
  });

  it('shortens a full note rather than losing the rest', () => {
    const notes = upgraded({ rest: 'lo necesario', notes: 'n'.repeat(300) }).notes as string;
    expect(notes).toHaveLength(300);
    expect(notes.endsWith(' · Descanso: lo necesario')).toBe(true);
  });

  it('upgrades the exceptions and keeps the rest days', () => {
    const result = upgradeRoutine({
      baseWeek: [],
      overrides: [
        { weekNumber: 2, weekday: 'mon', session: { title: 'Ligera', exercises: [legacy({ sets: 1 })] } },
        { weekNumber: 3, weekday: 'mon', session: null },
      ],
    });
    expect(result.changed).toBe(true);
    expect(result.overrides).toMatchObject([{ session: { title: 'Ligera', exercises: [{ rest: 90 }] } }, { session: null }]);
  });

  it('does not change what already has the new shape', () => {
    const first = upgradeRoutine({ baseWeek: [{ weekday: 'mon', title: '', exercises: [legacy()] }], overrides: [] });
    const second = upgradeRoutine({ baseWeek: first.baseWeek, overrides: first.overrides });
    expect(second.changed).toBe(false);
    expect(second.baseWeek).toEqual(first.baseWeek);
  });

  it('refuses an exercise that is neither the old nor the new shape', () => {
    expect(() => upgraded({ sets: undefined })).toThrow();
  });
});
