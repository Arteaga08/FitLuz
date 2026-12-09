// Mockup data. Sets are [type, reps, kg]; days use 0 = Monday.
const SET_TYPES = { warmup: 'Calentamiento', working: 'Normal', failure: 'Al fallo', drop: 'Drop' };
const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

const workouts = [
  { id: 'legs', name: 'Pierna', days: [1, 4], exercises: [
    { name: 'Sentadilla con barra', rest: 90, sets: [['warmup', 10, 20], ['warmup', 8, 30], ['working', 10, 45], ['working', 10, 45], ['failure', 8, 45]] },
    { name: 'Peso muerto rumano', rest: 60, sets: [['working', 12, 30], ['working', 12, 30], ['working', 12, 30], ['drop', 10, 20]] },
  ] },
  { id: 'push', name: 'Empuje', days: [0, 3], exercises: [
    { name: 'Press de banca', rest: 90, sets: [['warmup', 10, 20], ['working', 10, 30], ['working', 10, 30], ['working', 9, 30]] },
    { name: 'Press militar', rest: 60, sets: [['working', 12, 15], ['working', 11, 15], ['failure', 10, 15]] },
  ] },
  // Same Tuesday as Pierna: the owner may train twice a day (e.g. 11:00 and 17:00).
  { id: 'arms', name: 'Brazo', days: [1], exercises: [
    { name: 'Curl con barra', rest: 60, sets: [['working', 12, 15], ['working', 10, 15], ['working', 10, 15]] },
    { name: 'Extensión de tríceps en polea', rest: 60, sets: [['working', 12, 20], ['working', 12, 20], ['drop', 10, 15]] },
  ] },
];

export { SET_TYPES, DAYS, workouts };
