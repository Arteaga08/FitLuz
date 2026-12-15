// Starter catalog for seed-defaults. It is a sample to try the app with, in the same format a full catalog would use.
// Keys are stable identifiers (never shown to users): the seed upserts by them and never touches her edits.
type DefaultTerm = { key: string; name: string };
// measure is only written for the ones measured by time; the rest are reps and weight.
type DefaultExercise = { key: string; name: string; categoryKey: string; equipmentKey: string; measure?: 'time' };

const DEFAULT_CATEGORIES: readonly DefaultTerm[] = [
  { key: 'chest', name: 'Pecho' },
  { key: 'back', name: 'Espalda' },
  { key: 'shoulders', name: 'Hombro' },
  { key: 'biceps', name: 'Bíceps' },
  { key: 'triceps', name: 'Tríceps' },
  { key: 'quads', name: 'Cuádriceps' },
  { key: 'hamstrings', name: 'Femoral' },
  { key: 'glutes', name: 'Glúteo' },
  { key: 'calves', name: 'Pantorrilla' },
  { key: 'abs', name: 'Abdomen' },
  { key: 'cardio', name: 'Cardio' },
  { key: 'mobility', name: 'Movilidad' },
];

const DEFAULT_EQUIPMENT: readonly DefaultTerm[] = [
  { key: 'bodyweight', name: 'Peso corporal' },
  { key: 'dumbbells', name: 'Mancuernas' },
  { key: 'barbell', name: 'Barra' },
  { key: 'machine', name: 'Máquina' },
  { key: 'cable', name: 'Polea' },
  { key: 'band', name: 'Banda elástica' },
  { key: 'kettlebell', name: 'Kettlebell' },
  { key: 'other', name: 'Otro' },
];

const DEFAULT_EXERCISES: readonly DefaultExercise[] = [
  { key: 'bench-press', name: 'Press de banca con barra', categoryKey: 'chest', equipmentKey: 'barbell' },
  { key: 'incline-dumbbell-press', name: 'Press inclinado con mancuernas', categoryKey: 'chest', equipmentKey: 'dumbbells' },
  { key: 'push-up', name: 'Flexiones de pecho', categoryKey: 'chest', equipmentKey: 'bodyweight' },

  { key: 'pull-up', name: 'Dominadas', categoryKey: 'back', equipmentKey: 'bodyweight' },
  { key: 'barbell-row', name: 'Remo con barra', categoryKey: 'back', equipmentKey: 'barbell' },
  { key: 'lat-pulldown', name: 'Jalón al pecho', categoryKey: 'back', equipmentKey: 'cable' },

  { key: 'dumbbell-shoulder-press', name: 'Press militar con mancuernas', categoryKey: 'shoulders', equipmentKey: 'dumbbells' },
  { key: 'lateral-raise', name: 'Elevaciones laterales', categoryKey: 'shoulders', equipmentKey: 'dumbbells' },
  { key: 'face-pull', name: 'Face pull', categoryKey: 'shoulders', equipmentKey: 'cable' },

  { key: 'barbell-curl', name: 'Curl con barra', categoryKey: 'biceps', equipmentKey: 'barbell' },
  { key: 'hammer-curl', name: 'Curl martillo', categoryKey: 'biceps', equipmentKey: 'dumbbells' },
  { key: 'band-curl', name: 'Curl con banda elástica', categoryKey: 'biceps', equipmentKey: 'band' },

  { key: 'bench-dip', name: 'Fondos en banco', categoryKey: 'triceps', equipmentKey: 'bodyweight' },
  { key: 'cable-pushdown', name: 'Extensión de tríceps en polea', categoryKey: 'triceps', equipmentKey: 'cable' },
  { key: 'skull-crusher', name: 'Press francés con barra', categoryKey: 'triceps', equipmentKey: 'barbell' },

  { key: 'back-squat', name: 'Sentadilla con barra', categoryKey: 'quads', equipmentKey: 'barbell' },
  { key: 'leg-press', name: 'Prensa de piernas', categoryKey: 'quads', equipmentKey: 'machine' },
  { key: 'goblet-squat', name: 'Sentadilla goblet', categoryKey: 'quads', equipmentKey: 'kettlebell' },

  { key: 'romanian-deadlift', name: 'Peso muerto rumano', categoryKey: 'hamstrings', equipmentKey: 'barbell' },
  { key: 'leg-curl', name: 'Curl femoral en máquina', categoryKey: 'hamstrings', equipmentKey: 'machine' },
  { key: 'band-good-morning', name: 'Buenos días con banda elástica', categoryKey: 'hamstrings', equipmentKey: 'band' },

  { key: 'glute-bridge', name: 'Puente de glúteo', categoryKey: 'glutes', equipmentKey: 'bodyweight' },
  { key: 'hip-thrust', name: 'Hip thrust con barra', categoryKey: 'glutes', equipmentKey: 'barbell' },
  { key: 'cable-kickback', name: 'Patada de glúteo en polea', categoryKey: 'glutes', equipmentKey: 'cable' },

  { key: 'standing-calf-raise', name: 'Elevación de talones de pie', categoryKey: 'calves', equipmentKey: 'bodyweight' },
  { key: 'machine-calf-raise', name: 'Elevación de talones en máquina', categoryKey: 'calves', equipmentKey: 'machine' },
  { key: 'seated-calf-raise', name: 'Elevación de talones sentado con mancuerna', categoryKey: 'calves', equipmentKey: 'dumbbells' },

  { key: 'plank', name: 'Plancha', categoryKey: 'abs', equipmentKey: 'bodyweight', measure: 'time' },
  { key: 'crunch', name: 'Crunch abdominal', categoryKey: 'abs', equipmentKey: 'bodyweight' },
  { key: 'hanging-leg-raise', name: 'Elevación de piernas colgado', categoryKey: 'abs', equipmentKey: 'bodyweight' },

  { key: 'treadmill-walk', name: 'Caminata en caminadora', categoryKey: 'cardio', equipmentKey: 'machine', measure: 'time' },
  { key: 'stationary-bike', name: 'Bicicleta estática', categoryKey: 'cardio', equipmentKey: 'machine', measure: 'time' },
  { key: 'jumping-jacks', name: 'Saltos de tijera', categoryKey: 'cardio', equipmentKey: 'bodyweight', measure: 'time' },

  { key: 'hip-mobility', name: 'Movilidad de cadera', categoryKey: 'mobility', equipmentKey: 'bodyweight', measure: 'time' },
  { key: 'thoracic-rotation', name: 'Rotación torácica', categoryKey: 'mobility', equipmentKey: 'bodyweight', measure: 'time' },
  { key: 'band-hamstring-stretch', name: 'Estiramiento de isquiotibiales con banda', categoryKey: 'mobility', equipmentKey: 'band', measure: 'time' },
];

export { DEFAULT_CATEGORIES, DEFAULT_EQUIPMENT, DEFAULT_EXERCISES };
export type { DefaultExercise, DefaultTerm };
