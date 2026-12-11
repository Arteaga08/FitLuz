// Fictitious agenda. Today is Tuesday 8 December 2026 and it is 11:00.
const TODAY = 8;
const NOW = '11:00';
const DEFAULT_FEE = 700;

// The colour belongs to the label, never to the event.
const LABELS = {
  'Primera consulta': '#2563EB',
  Seguimiento: '#16A34A',
  'Actualizar rutina': '#9333EA',
  'Actualizar dieta': '#EA580C',
  Pendiente: '#6B7280',
};

const STATES = {
  pending_confirmation: ['Por confirmar', 'clock', 'warn'],
  confirmed: ['Confirmada', 'check-circle', ''],
  attended: ['Atendida', 'check', ''],
  no_show: ['No asistió', 'x-circle', 'bad'],
  cancelled: ['Cancelada', 'prohibit', 'bad'],
  open: ['Por hacer', 'square', ''],
  done: ['Hecho', 'check-square', 'done'],
};

const PATIENTS = ['Ana López', 'Carlos Ruiz', 'Iván Soto', 'Jorge Díaz', 'Luis Peña', 'Marta Gil', 'Sofía Mena'];

const cita = (id, day, time, patient, label, status, extra = {}) => ({ id, kind: 'appointment', day, time, patient, label, status, fee: DEFAULT_FEE, paid: false, minutes: 60, ...extra });
const task = (id, day, time, title, status, patient = '') => ({ id, kind: 'task', day, time, title, patient, label: 'Pendiente', status });

const events = [
  cita('a1', 7, '10:00', 'Jorge Díaz', 'Seguimiento', 'no_show'),
  cita('a2', 8, '09:00', 'Ana López', 'Seguimiento', 'attended', { paid: true }),
  cita('a3', 8, '11:30', 'Carlos Ruiz', 'Primera consulta', 'confirmed'),
  task('t1', 8, '12:00', 'Preparar plan de Carlos', 'open', 'Carlos Ruiz'),
  task('t2', 8, '', 'Mandar dieta a Luis', 'open', 'Luis Peña'),
  task('t3', 7, '', 'Pedir báscula', 'done'),
  cita('a4', 8, '17:00', 'Marta Gil', 'Actualizar dieta', 'pending_confirmation'),
  cita('a5', 9, '10:00', 'Luis Peña', 'Primera consulta', 'confirmed'),
  cita('a6', 10, '16:00', 'Sofía Mena', 'Seguimiento', 'pending_confirmation'),
  cita('a7', 11, '09:00', 'Iván Soto', 'Actualizar rutina', 'cancelled'),
  cita('a9', 29, '09:00', 'Ana López', 'Seguimiento', 'pending_confirmation'),
  cita('a8', 8, '10:00', 'Sofía Mena', 'Seguimiento', 'confirmed'),
];

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const LONG_WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const weekdayOf = (day) => (day - 7 + 7) % 7;
const nameOf = (event) => (event.kind === 'task' ? event.title : event.patient);
const find = (id) => events.find((event) => event.id === id) ?? events[2];
const onDay = (day) => events.filter((event) => event.day === day).sort((a, b) => a.time.localeCompare(b.time));
const hasStarted = (event) => event.day < TODAY || (event.day === TODAY && event.time <= NOW);
const endOf = ({ time, minutes }) => {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

export { TODAY, DEFAULT_FEE, LABELS, STATES, PATIENTS, WEEKDAYS, LONG_WEEKDAYS, events, weekdayOf, nameOf, find, onDay, hasStarted, endOf };
