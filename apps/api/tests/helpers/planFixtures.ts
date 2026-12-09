import type { PlanContent } from '@app/shared';
import { Types } from 'mongoose';
import { vi } from 'vitest';
import { Plan } from '../../src/models/Plan';
import { createPlanCodec } from '../../src/services/planCodec';
import { createPlanContent } from '../../src/services/planContent';
import { createPlanLifecycle } from '../../src/services/planLifecycle';
import { createPlanService } from '../../src/services/planService';
import { createDietTemplateService, createRoutineTemplateService } from '../../src/services/templateService';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { createLibraryServicesForTest, createTestExercise } from './libraryFixtures';
import { createSilentLogger } from './patientFixtures';

const PLAN_ENCRYPTION_KEY = 'fixture-key-0123456789-abcdefghij-0123456789-xyz';

const buildSeries = (count: number, { type = 'working', reps = '8-12', load = '' } = {}) =>
  Array.from({ length: count }, () => ({ type, reps, load }));

// Client-side shapes: only the exercise id travels, the server adds the three name snapshots.
const buildExerciseInput = (exerciseId: string, overrides: Record<string, unknown> = {}) => ({
  exerciseId,
  series: buildSeries(4),
  rest: 60,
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

// The plan services wired like the container does it: real library services, the test audit and a silent logger.
// `now` is injectable so isExpired can be tested without touching the clock.
const createPlanServicesForTest = ({ now }: { now?: () => Date } = {}) => {
  const library = createLibraryServicesForTest();
  const { audit, exerciseService, foodService } = library;
  const logger = { ...createSilentLogger(), warn: vi.fn() };
  const codec = createPlanCodec({ cipher: createFieldCipher(PLAN_ENCRYPTION_KEY, 'clinical'), logger });
  const content = createPlanContent({ exercises: exerciseService, foods: foodService, logger });
  const routineTemplateService = createRoutineTemplateService({ audit, content });
  const dietTemplateService = createDietTemplateService({ audit, content });
  const planService = createPlanService({
    codec,
    audit,
    content,
    routineTemplates: routineTemplateService,
    dietTemplates: dietTemplateService,
    ...(now ? { now } : {}),
  });
  const planLifecycle = createPlanLifecycle({
    plans: planService,
    codec,
    routineTemplates: routineTemplateService,
    dietTemplates: dietTemplateService,
  });
  return { library, audit, logger, codec, content, routineTemplateService, dietTemplateService, planService, planLifecycle };
};

const EMPTY_CONTENT: PlanContent = { routine: { baseWeek: [], overrides: [] }, diet: { days: [], notes: '' } };

type TestPlanOverrides = {
  title?: string;
  startDate?: string;
  endDate?: string;
  status?: 'draft' | 'active' | 'archived';
  copiedFromPlanId?: string | null;
  content?: Partial<PlanContent>;
  // For tests that read it back through the app: pass env.encryptionKey.
  encryptionKey?: string;
};

// A plan straight from the model with its content encrypted by the same codec the services use.
const createTestPlan = async (patientId: string, overrides: TestPlanOverrides = {}) => {
  const { startDate = '2026-12-07', endDate = '2026-12-20', content, encryptionKey = PLAN_ENCRYPTION_KEY, ...rest } = overrides;
  const codec = createPlanCodec({ cipher: createFieldCipher(encryptionKey, 'clinical'), logger: createSilentLogger() });
  const _id = new Types.ObjectId();
  return Plan.create({
    _id,
    patientId,
    title: 'Plan de prueba',
    ...rest,
    startDate: new Date(`${startDate}T00:00:00.000Z`),
    endDate: new Date(`${endDate}T00:00:00.000Z`),
    content: codec.encrypt(_id.toString(), { ...EMPTY_CONTENT, ...content }),
  });
};

export {
  PLAN_ENCRYPTION_KEY,
  buildDietInput,
  buildExerciseInput,
  buildPlanInput,
  buildRoutineInput,
  buildSeries,
  createPlanServicesForTest,
  createTestExercises,
  createTestPlan,
};
