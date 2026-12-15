import type { DietContent, PlanDetail, RoutineExercise, Weekday } from '@app/shared';
import { buildPatientPlanView } from '../../src/services/pdfViewModels/patientPlanView';
import { catalog, entry, plan } from '../services/pdfViewModels/fixtures';

const WEEK: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const move = (name: string, equipment: string, notes = ''): RoutineExercise => ({
  exerciseId: name,
  nameSnapshot: name,
  categoryNameSnapshot: 'Categoría',
  equipmentNameSnapshot: equipment,
  measure: 'reps_weight' as const,
  series: Array.from({ length: 4 }, () => ({ type: 'working' as const, reps: '10-12', load: '40 kg', durationSeconds: null })),
  rest: 90,
  notes,
});

const food = (foodName: string, portion = '') => ({ foodName, portion });

const diet: DietContent = {
  days: WEEK.map((weekday) => ({
    weekday,
    meals: [
      { name: 'Desayuno', items: [food('Avena', '1 taza'), food('Plátano', '1 pieza'), food('Claras', '4 piezas')], notes: '' },
      { name: 'Comida', items: [food('Pechuga de pollo', '150 g'), food('Arroz', '1 taza'), food('Ensalada verde')], notes: '' },
      ...(weekday === 'tue' || weekday === 'sun'
        ? [{ name: 'Colación', items: [food('Yogur griego', '1 taza'), food('Nueces', '20 g')], notes: 'Solo en descanso' }]
        : []),
      { name: 'Cena', items: [food('Atún', '1 lata'), food('Tortillas', '2'), food('Aguacate', '⅓')], notes: '' },
    ],
  })),
  notes: 'Toma 2 litros de agua al día. Puedes cambiar la comida de un día por la de otro. Verduras verdes sin límite.',
};

const routine: PlanDetail['routine'] = {
  baseWeek: [
    { weekday: 'mon', title: 'Pierna', exercises: [move('Sentadilla', 'Barra', 'Baja en 3 segundos'), move('Peso muerto rumano', 'Mancuernas'), move('Desplante caminando', 'Mancuernas'), move('Elevación de talón', 'Máquina')] },
    { weekday: 'wed', title: 'Empuje', exercises: [move('Press de banca', 'Barra'), move('Press militar', 'Mancuernas'), move('Press inclinado', 'Mancuernas'), move('Extensión de tríceps', 'Polea')] },
    { weekday: 'fri', title: 'Jalón', exercises: [move('Jalón al pecho', 'Polea'), move('Remo con barra', 'Barra'), move('Face pull', 'Polea'), move('Curl de bíceps', 'Mancuernas')] },
    { weekday: 'sat', title: 'Cardio y core', exercises: [move('Caminata inclinada', 'Caminadora'), move('Plancha', 'Peso corporal')] },
    { weekday: 'sun', title: 'Caminar 30 min', exercises: [] },
  ],
  overrides: [
    { weekNumber: 2, weekday: 'wed', session: null },
    { weekNumber: 3, weekday: 'fri', session: { title: 'Ligera', exercises: [move('Jalón al pecho', 'Polea')] } },
  ],
};

const measurements = [
  entry('2026-11-09', { weightKg: 70.2, bmi: 25.8, bodyFatPct: 28.7, muscleMassKg: 27.3, visceralFat: 7, basalMetabolismKcal: 1405, dailyCaloriesKcal: 1800 }),
  entry('2026-12-07', { weightKg: 68.4, bmi: 25.1, bodyFatPct: 27.3, muscleMassKg: 27.9, visceralFat: 6, basalMetabolismKcal: 1420, dailyCaloriesKcal: 1800 }),
];

const patient = { firstName: 'Ana', lastName: 'López', birthDate: '1992-03-01', heightCm: 165 };

const samplePlanView = (content: Partial<Pick<PlanDetail, 'diet' | 'routine'>> = {}) =>
  buildPatientPlanView({
    plan: { ...plan, title: 'Fuerza · Bloque 2', diet, routine, ...content },
    patient,
    history: measurements,
    catalog,
    today: '2026-12-07',
  });

const branding = { clinicName: 'Consultorio de ejemplo', color: '#1f4fd8', logo: null };

export { branding, diet, measurements, move, routine, samplePlanView };
