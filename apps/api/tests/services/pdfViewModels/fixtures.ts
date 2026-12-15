import type { MeasurementValues, MetricCatalogDto, PlanDetail, RoutineExercise } from '@app/shared';
import { BUILTIN_METRICS } from '../../../src/config/tracking';
import type { DatedValues } from '../../../src/services/trackingAnalytics';

const catalog: MetricCatalogDto = {
  builtin: BUILTIN_METRICS.map(({ key, label, unit, computed }) => ({ key, label, unit, computed: Boolean(computed) })),
  custom: [{ id: 'c1', label: 'Presión', unit: 'mmHg', active: false }],
};

const entry = (date: string, values: Partial<MeasurementValues>): DatedValues => ({
  date,
  values: { weightKg: 70, bmi: 24, heightCmSnapshot: 170, custom: [], notes: 'nota privada', ...values },
});

const exercise: RoutineExercise = {
  exerciseId: 'e1',
  nameSnapshot: 'Sentadilla',
  categoryNameSnapshot: 'Pierna',
  equipmentNameSnapshot: 'Barra',
  measure: 'reps_weight' as const,
  series: Array.from({ length: 4 }, () => ({ type: 'working' as const, reps: '10-12', load: '40 kg', durationSeconds: null })),
  rest: 90,
  notes: '',
};

// Starts on Monday 2026-12-07 and lasts three weeks.
const plan: PlanDetail = {
  id: 'p1',
  patientId: 'pa1',
  title: 'Fuerza',
  startDate: '2026-12-07',
  endDate: '2026-12-27',
  status: 'active',
  weekCount: 3,
  isExpired: false,
  copiedFromPlanId: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  templateRefs: { routineTemplateId: null, dietTemplateId: null },
  routine: {
    baseWeek: [
      { weekday: 'fri', title: 'Empuje', exercises: [exercise] },
      { weekday: 'mon', title: 'Pierna', exercises: [exercise] },
    ],
    overrides: [
      { weekNumber: 3, weekday: 'mon', session: null },
      { weekNumber: 2, weekday: 'fri', session: { title: 'Ligera', exercises: [exercise] } },
    ],
  },
  diet: {
    days: [{ weekday: 'mon', meals: [{ name: 'Desayuno', items: [{ foodName: 'Avena', portion: '1 taza' }], notes: 'Sin azúcar' }] }],
    notes: 'Tomar agua',
  },
};

export { catalog, entry, exercise, plan };
