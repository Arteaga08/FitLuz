import { describe, expect, it } from 'vitest';
import { buildDietCalendar, buildRoutineCalendar } from '../../../src/services/pdfViewModels/planSections';
import { exercise, plan } from './fixtures';

const meal = (name: string, food = name, notes = '') => ({ name, items: [{ foodName: food, portion: '' }], notes });

describe('buildRoutineCalendar', () => {
  it('always has the seven days from Monday, with rest where there are no exercises', () => {
    const calendar = buildRoutineCalendar(plan);
    expect(calendar?.days.map((day) => day.label)).toEqual(['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']);
    expect(calendar?.days.map((day) => day.exercises.length)).toEqual([1, 0, 0, 0, 1, 0, 0]);
    expect(calendar?.days[0]?.title).toBe('Pierna');
    expect(calendar?.days[0]?.exercises[0]).toEqual({
      name: 'Sentadilla',
      equipment: 'Barra',
      volume: '4 × 10-12',
      detail: '40 kg · desc. 90 s',
      notes: '',
    });
  });

  it('keeps the title of a day without exercises and omits empty parts', () => {
    const calendar = buildRoutineCalendar({
      ...plan,
      routine: {
        baseWeek: [
          { weekday: 'mon', title: 'Pierna', exercises: [{ ...exercise, reps: '', load: '', rest: '' }] },
          { weekday: 'tue', title: 'Caminar 30 min', exercises: [] },
        ],
        overrides: [],
      },
    });
    expect(calendar?.days[0]?.exercises[0]).toMatchObject({ volume: '4 series', detail: '' });
    expect(calendar?.days[1]).toMatchObject({ title: 'Caminar 30 min', exercises: [] });
  });

  it('lists the exceptions by week with their real date', () => {
    expect(buildRoutineCalendar(plan)?.changes).toEqual([
      { when: 'Viernes 18 dic (semana 2)', summary: 'Ligera: Sentadilla 4 × 10-12, 40 kg' },
      { when: 'Lunes 21 dic (semana 3)', summary: 'Descanso' },
    ]);
  });

  it('is null when there is no routine', () => {
    expect(buildRoutineCalendar({ ...plan, routine: { baseWeek: [], overrides: [] } })).toBeNull();
  });
});

describe('buildDietCalendar', () => {
  it('puts one row per meal and one cell per day', () => {
    const calendar = buildDietCalendar(plan.diet);
    expect(calendar?.days).toHaveLength(7);
    expect(calendar?.rows).toHaveLength(1);
    expect(calendar?.rows[0]?.name).toBe('Desayuno');
    expect(calendar?.rows[0]?.cells[0]).toEqual({ items: ['Avena, 1 taza'], notes: 'Sin azúcar' });
    expect(calendar?.rows[0]?.cells[1]).toEqual({ items: [], notes: '' });
    expect(calendar?.notes).toBe('Tomar agua');
  });

  it('adds an extra meal of one day in its place, without moving the others', () => {
    const calendar = buildDietCalendar({
      days: [
        { weekday: 'mon', meals: [meal('Desayuno'), meal('Comida'), meal('Cena')] },
        { weekday: 'tue', meals: [meal('desayuno'), meal('Colación'), meal('Comida'), meal('Cena')] },
        { weekday: 'sun', meals: [meal('Desayuno'), meal('Comida'), meal('Cena'), meal('Colación', 'Fruta')] },
      ],
      notes: '',
    });
    expect(calendar?.rows.map((row) => row.name)).toEqual(['Desayuno', 'Colación', 'Comida', 'Cena']);
    expect(calendar?.rows[1]?.cells.map((cell) => cell.items.join())).toEqual(['', 'Colación', '', '', '', '', 'Fruta']);
  });

  it('keeps two meals with the same name on the same day apart', () => {
    const calendar = buildDietCalendar({ days: [{ weekday: 'mon', meals: [meal('Colación', 'A'), meal('Colación', 'B')] }], notes: '' });
    expect(calendar?.rows.map((row) => row.cells[0]?.items[0])).toEqual(['A', 'B']);
  });

  it('writes the fractions the font cannot draw', () => {
    const calendar = buildDietCalendar({ days: [{ weekday: 'mon', meals: [meal('Cena', 'Aguacate ⅓')] }], notes: '⅔ de taza' });
    expect(calendar?.rows[0]?.cells[0]?.items).toEqual(['Aguacate 1/3']);
    expect(calendar?.notes).toBe('2/3 de taza');
  });

  it('cuts a huge meal into continuation rows so no row is taller than a sheet', () => {
    const items = Array.from({ length: 20 }, (_, index) => ({ foodName: `Alimento número ${index + 1} con un nombre muy largo`, portion: '1 taza' }));
    const calendar = buildDietCalendar({ days: [{ weekday: 'mon', meals: [{ name: 'Comida', items, notes: 'Al final' }] }], notes: '' });
    expect(calendar!.rows.length).toBeGreaterThan(1);
    expect(calendar!.rows[0]?.name).toBe('Comida');
    expect(calendar!.rows[1]?.name).toBe('Comida (sigue)');
    expect(calendar!.rows.flatMap((row) => row.cells[0]!.items)).toHaveLength(20);
    expect(calendar!.rows.map((row) => row.cells[0]!.notes).join('')).toBe('Al final');
  });

  it('is null when there is no diet', () => {
    expect(buildDietCalendar({ days: [], notes: '' })).toBeNull();
  });
});
