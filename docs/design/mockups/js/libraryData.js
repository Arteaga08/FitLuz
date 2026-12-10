// In-memory sample data for the library mockup.
const categories = ['Pecho', 'Espalda', 'Hombro', 'Bíceps', 'Tríceps', 'Cuádriceps', 'Femoral', 'Glúteo', 'Pantorrilla', 'Abdomen', 'Cardio', 'Movilidad'].map((name) => ({ name, active: true }));
const equipment = ['Peso corporal', 'Mancuernas', 'Barra', 'Máquina', 'Polea', 'Banda elástica', 'Kettlebell', 'Otro'].map((name) => ({ name, active: true }));

const exercise = (name, category, gear, active = true) => ({ name, category, gear, active, photo: null });
const exercises = [
  exercise('Curl femoral', 'Femoral', 'Máquina'),
  exercise('Elevación lateral', 'Hombro', 'Mancuernas'),
  exercise('Hip thrust', 'Glúteo', 'Barra'),
  exercise('Jalón al pecho', 'Espalda', 'Polea'),
  exercise('Peso muerto rumano', 'Femoral', 'Barra'),
  exercise('Plancha', 'Abdomen', 'Peso corporal'),
  exercise('Press de banca', 'Pecho', 'Barra'),
  exercise('Sentadilla con barra', 'Cuádriceps', 'Barra'),
  exercise('Sentadilla en Smith', 'Cuádriceps', 'Máquina', false),
  exercise('Zancadas', 'Cuádriceps', 'Mancuernas'),
];

const foods = [
  ['Arroz cocido', '1 taza'], ['Avena', '40 g'], ['Claras de huevo', '4 piezas'], ['Manzana', '1 pieza'],
  ['Pechuga de pollo', '150 g'], ['Salmón', '120 g'], ['Tortilla de maíz', '2 piezas'], ['Yogur griego', ''],
].map(([name, portion]) => ({ name, portion }));

const set = (type, reps, load) => ({ type, reps, load });
const move = (name, rest, series, notes = '') => ({ name, rest, series, notes });
// Weekdays are indexes, Monday = 0.
const routines = [
  {
    name: 'Fuerza 3 días',
    days: {
      0: { title: 'Pierna', moves: [
        move('Sentadilla con barra', 120, [set('warmup', '12', '20 kg'), set('working', '8-10', '50 kg'), set('working', '8-10', '50 kg')], 'Baja hasta paralelo.'),
        move('Peso muerto rumano', 90, [set('working', '10', '40 kg'), set('failure', 'Máx.', '40 kg')]),
      ] },
      2: { title: 'Empuje', moves: [move('Press de banca', 120, [set('warmup', '12', '20 kg'), set('working', '8', '35 kg')])] },
      4: { title: 'Jalón', moves: [move('Jalón al pecho', 90, [set('working', '10', '35 kg'), set('drop', '8', '25 kg')])] },
    },
  },
  { name: 'Glúteo y pierna', days: { 1: { title: 'Glúteo', moves: [move('Hip thrust', 90, [set('working', '12', '60 kg')])] } } },
];

const meal = (name, items, notes = '') => ({ name, items: items.map(([food, portion]) => ({ food, portion })), notes });
const diets = [
  {
    name: 'Recomposición 1800',
    notes: 'Dos litros de agua al día.',
    days: {
      0: { meals: [
        meal('Desayuno', [['Claras de huevo', '4 piezas'], ['Avena', '40 g']]),
        meal('Comida', [['Pechuga de pollo', '150 g'], ['Arroz cocido', '1 taza']], 'Ensalada libre.'),
      ] },
      1: { meals: [meal('Desayuno', [['Yogur griego', '1 taza'], ['Manzana', '1 pieza']])] },
    },
  },
];

export { categories, equipment, exercises, foods, routines, diets };
