import type { RoutineSet, SetType } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { buildDietCalendar, buildRoutineCalendar } from '../../../src/services/pdfViewModels/planSections';
import { exercise, plan } from './fixtures';

const sets = (count: number, type: SetType, reps = '', load = ''): RoutineSet[] =>
  Array.from({ length: count }, () => ({ type, reps, load, durationSeconds: null }));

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
      detail: '40 kg · desc. 1 min 30 s',
      notes: '',
    });
  });

  it('keeps the title of a day without exercises and omits empty parts', () => {
    const calendar = buildRoutineCalendar({
      ...plan,
      routine: {
        baseWeek: [
          { weekday: 'mon', title: 'Pierna', exercises: [{ ...exercise, series: sets(4, 'working'), rest: null }] },
          { weekday: 'tue', title: 'Caminar 30 min', exercises: [] },
        ],
        overrides: [],
      },
    });
    expect(calendar?.days[0]?.exercises[0]).toMatchObject({ volume: '4 series', detail: '' });
    expect(calendar?.days[1]).toMatchObject({ title: 'Caminar 30 min', exercises: [] });
  });

  const viewOf = (series: RoutineSet[], rest: number | null = null) =>
    buildRoutineCalendar({
      ...plan,
      routine: { baseWeek: [{ weekday: 'mon', title: '', exercises: [{ ...exercise, series, rest }] }], overrides: [] },
    })?.days[0]?.exercises[0];

  it('groups equal sets in a row and names the ones that are not working sets', () => {
    const series = [...sets(1, 'warmup', '15'), ...sets(3, 'working', '10'), ...sets(1, 'failure'), ...sets(1, 'drop', '12')];
    expect(viewOf(series)?.volume).toBe('1 aprox. × 15 · 3 × 10 · 1 al fallo · 1 drop × 12');
    expect(viewOf([...sets(2, 'warmup'), ...sets(1, 'failure', '8'), ...sets(2, 'drop')])?.volume).toBe('2 aprox. · 1 al fallo × 8 · 2 drop');
  });

  it('writes the target time of a time exercise: "3 × 45 s", "5 min", "1 min 30 s"', () => {
    const timed = (count: number, durationSeconds: number): RoutineSet[] =>
      Array.from({ length: count }, () => ({ type: 'working' as const, reps: '', load: '', durationSeconds }));
    expect(viewOf(timed(3, 45))?.volume).toBe('3 × 45 s');
    expect(viewOf(timed(1, 300))?.volume).toBe('1 × 5 min');
    expect(viewOf([...timed(2, 90), ...timed(1, 45)])?.volume).toBe('2 × 1 min 30 s · 1 × 45 s');
  });

  it('writes a shared load once', () => {
    expect(viewOf([...sets(1, 'warmup', '15', '20 kg'), ...sets(3, 'working', '10', '20 kg')])?.detail).toBe('20 kg');
  });

  it('writes the load of each group when they differ, in the order of the volume', () => {
    const series = [...sets(1, 'warmup', '15'), ...sets(2, 'working', '10', '40 kg'), ...sets(1, 'working', '8', '45 kg')];
    expect(viewOf(series)).toMatchObject({ volume: '1 aprox. × 15 · 2 × 10 · 1 × 8', detail: '— · 40 kg · 45 kg' });
  });

  it.each([
    [0, 'sin descanso'],
    [45, 'desc. 45 s'],
    [120, 'desc. 2 min'],
    [150, 'desc. 2 min 30 s'],
  ])('writes a rest of %i seconds as "%s"', (rest, detail) => {
    expect(viewOf(sets(3, 'working', '10'), rest)?.detail).toBe(detail);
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
  it('puts one row per day and one column per meal', () => {
    const calendar = buildDietCalendar(plan.diet);
    expect(calendar?.meals).toEqual(['Desayuno']);
    expect(calendar?.rows.map((row) => row.name)).toEqual(['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']);
    expect(calendar?.rows.map((row) => row.weekend)).toEqual([false, false, false, false, false, true, true]);
    expect(calendar?.rows[0]?.cells).toEqual([{ items: ['Avena, 1 taza'], notes: 'Sin azúcar' }]);
    expect(calendar?.rows[1]?.cells).toEqual([{ items: [], notes: '' }]);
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
    expect(calendar?.meals).toEqual(['Desayuno', 'Colación', 'Comida', 'Cena']);
    expect(calendar?.rows.map((row) => row.cells[1]?.items.join())).toEqual(['', 'Colación', '', '', '', '', 'Fruta']);
  });

  it('keeps two meals with the same name on the same day apart', () => {
    const calendar = buildDietCalendar({ days: [{ weekday: 'mon', meals: [meal('Colación', 'A'), meal('Colación', 'B')] }], notes: '' });
    expect(calendar?.rows[0]?.cells.map((cell) => cell.items[0])).toEqual(['A', 'B']);
  });

  it('writes the fractions the font cannot draw', () => {
    const calendar = buildDietCalendar({ days: [{ weekday: 'mon', meals: [meal('Cena', 'Aguacate ⅓')] }], notes: '⅔ de taza' });
    expect(calendar?.rows[0]?.cells[0]?.items).toEqual(['Aguacate 1/3']);
    expect(calendar?.notes).toBe('2/3 de taza');
  });

  it('cuts a huge meal into continuation rows so no row is taller than a sheet', () => {
    const items = Array.from({ length: 20 }, (_, index) => ({ foodName: `Alimento número ${index + 1} con un nombre muy largo, muy largo, muy largo, muy largo, muy largo, muy largo`, portion: '1 taza' }));
    const meals = [{ name: 'Comida', items, notes: 'Al final' }, meal('Desayuno'), meal('Colación'), meal('Merienda'), meal('Cena')];
    const calendar = buildDietCalendar({ days: [{ weekday: 'mon', meals }], notes: '' });
    expect(calendar!.rows.length).toBeGreaterThan(7);
    expect(calendar!.rows[0]?.name).toBe('Lunes');
    expect(calendar!.rows[1]?.name).toBe('Lunes (sigue)');
    expect(calendar!.rows.flatMap((row) => row.cells[0]!.items)).toHaveLength(20);
    expect(calendar!.rows.map((row) => row.cells[0]!.notes).join('')).toBe('Al final');
  });

  it('has indications and no table when there are no meals', () => {
    expect(buildDietCalendar({ days: [], notes: 'Tomar agua' })?.rows).toEqual([]);
  });

  it('keeps the dish of a meal apart from its foods, only in its first row', () => {
    const items = Array.from({ length: 20 }, (_, index) => ({ foodName: `Alimento número ${index + 1} con un nombre muy largo, muy largo, muy largo, muy largo, muy largo, muy largo`, portion: '1 taza' }));
    const meals = [{ name: 'Comida', dish: 'Carne con verduras ⅓', items, notes: '' }, meal('Desayuno'), meal('Colación'), meal('Merienda'), meal('Cena')];
    const calendar = buildDietCalendar({ days: [{ weekday: 'mon', meals }], notes: '' });
    expect(calendar?.rows[0]?.cells[0]?.dish).toBe('Carne con verduras 1/3');
    expect(calendar?.rows[1]?.cells[0]?.dish).toBeUndefined();
  });

  it('gives more room to the columns that have more to say', () => {
    const long = { name: 'Comida', items: [{ foodName: 'Pechuga de pollo a la plancha con verduras al vapor', portion: '150 g' }], notes: '' };
    const calendar = buildDietCalendar({ days: [{ weekday: 'mon', meals: [long, meal('Cena', 'Pan')] }], notes: '' });
    const [wide, narrow] = calendar!.widths;
    expect(wide).toBeGreaterThan(narrow!);
    expect(wide! + narrow!).toBeCloseTo(682);
  });

  it('is null when there is no diet', () => {
    expect(buildDietCalendar({ days: [], notes: '' })).toBeNull();
  });
});
