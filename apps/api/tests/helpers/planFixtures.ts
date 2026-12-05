import { createTestExercise } from './libraryFixtures';

// Client-side shapes: only the exercise id travels, the server adds the three name snapshots.
const buildExerciseInput = (exerciseId: string, overrides: Record<string, unknown> = {}) => ({
  exerciseId,
  sets: 4,
  reps: '8-12',
  load: '',
  rest: '60 s',
  notes: '',
  ...overrides,
});

const buildRoutineInput = (exerciseIds: string[], overrides: Record<string, unknown> = {}) => ({
  baseWeek: [
    { weekday: 'mon', title: 'Pierna', exercises: exerciseIds.map((id) => buildExerciseInput(id)) },
    { weekday: 'wed', title: 'Pecho', exercises: exerciseIds.slice(0, 1).map((id) => buildExerciseInput(id)) },
  ],
  overrides: [],
  ...overrides,
});

const buildDietInput = (overrides: Record<string, unknown> = {}) => ({
  days: [
    {
      weekday: 'mon',
      meals: [
        { name: 'Desayuno', items: [{ foodName: 'Avena', portion: '1 taza' }, { foodName: 'Plátano', portion: '1 pieza' }], notes: '' },
        { name: 'Comida', items: [{ foodName: 'Pollo a la plancha', portion: '150 g' }], notes: 'Sin aceite' },
      ],
    },
  ],
  notes: '',
  ...overrides,
});

const buildPlanInput = (overrides: Record<string, unknown> = {}) => ({
  title: 'Plan de diciembre',
  startDate: '2026-12-07',
  endDate: '2026-12-20',
  ...overrides,
});

// Two library exercises, enough for a routine with two sessions.
const createTestExercises = async () => [
  await createTestExercise({ name: 'Sentadilla' }),
  await createTestExercise({ name: 'Press de banca' }),
];

export { buildDietInput, buildExerciseInput, buildPlanInput, buildRoutineInput, createTestExercises };
