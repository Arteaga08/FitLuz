import { icon, btn, closeBtn, field } from './ui.js';
import { TODAY, DEFAULT_FEE, LABELS, STATES, WEEKDAYS, weekdayOf, nameOf, hasStarted, endOf } from './agendaData.js';

const money = (pesos) => `$${pesos.toLocaleString('es-MX')}`;
const dayText = (day) => `${WEEKDAYS[weekdayOf(day)]} ${day} de diciembre`;
const whenText = (event) => `${dayText(event.day)}, ${!event.time ? 'todo el día' : event.kind === 'task' ? event.time : `${event.time} a ${endOf(event)}`}`;
const head = (title, sub = '') => `<div class="d-head"><div class="spacer"><h2>${title}</h2>${sub ? `<p class="muted small">${sub}</p>` : ''}</div>${closeBtn}</div>`;
const errorLine = (id) => `<p class="error small spacer" id="${id}" role="alert"></p>`;

const select = (label, id, options, current) =>
  `<label class="field">${label}<select class="input" id="${id}">${options.map(([value, text]) => `<option value="${value}" ${String(value) === String(current) ? 'selected' : ''}>${text}</option>`).join('')}</select></label>`;
const labelSelect = (current) => select('Etiqueta', 'fLabel', Object.keys(LABELS).map((name) => [name, name]), current);
const times = Array.from({ length: 65 }, (_, i) => `${String(6 + Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`);
const timeSelect = (current, allDay) => select('Hora', 'fTime', [...(allDay ? [['', 'Todo el día']] : []), ...times.map((t) => [t, t])], current);
const durationSelect = (current) => select('Duración', 'fMinutes', [30, 45, 60, 90, 120].map((m) => [m, `${m} minutos`]), current);
const dayField = (day) => field('Día', `id="fDay" type="date" min="2026-12-0${TODAY}" value="2026-12-${String(day).padStart(2, '0')}"`);

// The app uses its own search list: type, then pick one.
const patientPicker = (label, current = '') => `
  <div class="field patient-pick">
    <label for="fPatient">${label}</label>
    <input class="input" id="fPatient" role="combobox" aria-expanded="false" autocomplete="off" placeholder="Buscar por nombre" value="${current}" data-input="patientSearch">
    <div class="pick-list" role="listbox" hidden></div>
  </div>`;

const statusButtons = (event) => {
  const set = (label, status, options = {}) => btn(label, { ...options, act: 'setStatus', arg: `${event.id}|${status}` });
  const visit = hasStarted(event) ? btn('Atendida', { act: 'attended', arg: event.id }) + set('No asistió', 'no_show') : '';
  const reschedule = btn('Reagendar', { ico: 'calendar', act: 'reschedule', arg: event.id });
  const openOnes = visit + reschedule + btn('Cancelar cita', { kind: 'danger', act: 'askCancel', arg: event.id });
  const reopen = set('Volver a confirmada', 'confirmed', { ico: 'arrow-counter-clockwise' });
  if (event.status === 'pending_confirmation') return set('Confirmar', 'confirmed', { kind: 'primary', ico: 'check' }) + openOnes;
  if (event.status === 'confirmed') return openOnes;
  if (event.status === 'attended') return reopen;
  return reopen + reschedule;
};

const eventDetail = (event) => {
  const [state, ico, cls] = STATES[event.status];
  const isTask = event.kind === 'task';
  const showPayment = !isTask && event.fee > 0 && (event.paid || event.status === 'attended');
  const payment = !showPayment ? '' : event.paid ? `<span class="chip ok">${icon('check')}Pagada</span>` : `<span class="chip bad">${icon('warning')}Pendiente de pago</span>`;
  const taskButtons = event.status === 'done'
    ? btn('Volver a por hacer', { ico: 'arrow-counter-clockwise', act: 'setStatus', arg: `${event.id}|open` })
    : btn('Marcar hecho', { kind: 'primary', ico: 'check', act: 'setStatus', arg: `${event.id}|done` });
  return `
  ${head(nameOf(event), whenText(event))}
  <div class="d-body">
    <div class="row wrap" style="gap:6px;margin-bottom:14px"><span class="chip"><span class="dot" style="--tag:${LABELS[event.label]}"></span>${event.label}</span><span class="chip ${cls === 'done' ? '' : cls}">${icon(ico)}${state}</span>${isTask ? '' : `<span class="chip">${money(event.fee)}</span>`}${payment}</div>
    ${isTask && event.patient ? `<p class="muted small" style="margin-bottom:14px">Paciente: ${event.patient}</p>` : ''}
    <div class="actions">${!isTask && event.status === 'attended' && !event.paid && event.fee ? btn('Marcar pagada', { kind: 'primary', ico: 'check', act: 'markPaid', arg: event.id }) : ''}${isTask ? taskButtons : statusButtons(event)}</div>
  </div>
  <div class="quick">${btn('Editar', { kind: 'ghost', ico: 'pencil-simple', act: 'editEvent', arg: event.id })}${isTask ? '' : btn('WhatsApp', { kind: 'ghost', ico: 'whatsapp-logo' }) + btn('Expediente', { kind: 'ghost', ico: 'folder-user', act: 'file', arg: 'follow' })}</div>`;
};

const appointmentForm = ({ day = 10, time = '10:00', patient = '' } = {}) => `
  ${head('Nueva cita')}
  <div class="d-body"><div class="grid2">
    ${patientPicker('Paciente', patient)}${labelSelect('Seguimiento')}
    ${dayField(day)}${timeSelect(time)}
    ${durationSelect(60)}${field('Cuota (pesos)', `id="fFee" inputmode="decimal" value="${DEFAULT_FEE}"`)}
  </div></div>
  <div class="d-foot">${errorLine('formError')}${btn('Cancelar', { act: 'close' })}${btn('Guardar', { kind: 'primary', act: 'saveForm', arg: 'appointment' })}</div>`;

const taskForm = (event) => `
  ${head(event ? 'Editar pendiente' : 'Nuevo pendiente')}
  <div class="d-body"><div class="grid2">
    ${field('Qué hay que hacer', `id="fTitle" maxlength="120" value="${event?.title ?? ''}"`)}
    ${event ? `<p class="field">Paciente<span class="muted">${event.patient || 'Sin paciente'}</span></p>` : patientPicker('Paciente (opcional)')}
    ${labelSelect(event?.label ?? 'Pendiente')}${dayField(event?.day ?? 10)}
    ${timeSelect(event?.time ?? '', true)}
  </div></div>
  <div class="d-foot">${errorLine('formError')}${btn('Cancelar', { act: 'close' })}${btn('Guardar', { kind: 'primary', act: 'saveForm', arg: event ? `edit|${event.id}` : 'task' })}</div>`;

// Patient and time are not editable here: the time moves with "Reagendar".
const editAppointment = (event) => `
  ${head('Editar cita', `${event.patient} · ${whenText(event)}`)}
  <div class="d-body"><div class="grid2">
    ${labelSelect(event.label)}
    ${field('Cuota (pesos)', `id="fFee" inputmode="decimal" value="${event.fee}" ${event.paid ? 'disabled' : ''}`)}
  </div>${event.paid ? '<p class="muted small" style="margin-top:10px">Ya está pagada: la cuota no se puede cambiar.</p>' : ''}</div>
  <div class="d-foot">${errorLine('formError')}${btn('Cancelar', { act: 'close' })}${btn('Guardar', { kind: 'primary', act: 'saveForm', arg: `edit|${event.id}` })}</div>`;

const rescheduleForm = (event) => `
  ${head('Reagendar', `${event.patient} · ahora ${whenText(event)}`)}
  <div class="d-body"><div class="grid2">${dayField(Math.max(event.day, TODAY))}${timeSelect(event.time)}</div>
    <p class="muted small" style="margin-top:10px">La cita vuelve a “Por confirmar” y conserva su duración y su cuota.</p></div>
  <div class="d-foot">${errorLine('formError')}${btn('Cancelar', { act: 'close' })}${btn('Cambiar la cita', { kind: 'primary', act: 'saveForm', arg: `move|${event.id}` })}</div>`;

const cancelQuestion = (event) => `
  ${head('¿Cancelar la cita?')}
  <div class="d-body"><p class="muted">${event.patient}, ${whenText(event)}. Podrás volver a confirmarla después.</p></div>
  <div class="d-foot">${btn('No, dejarla', { act: 'close' })}${btn('Cancelar cita', { kind: 'danger', act: 'setStatus', arg: `${event.id}|cancelled` })}</div>`;

const paidQuestion = (event) => `
  ${head('¿Te pagó la consulta?')}
  <div class="d-body"><p>La cita queda como atendida. Cuota: ${money(event.fee)}.</p>
    <label class="mock-only"><input type="checkbox" id="mockFail"> Solo maqueta: simular que falla el pago</label></div>
  <div class="d-foot">${errorLine('paidError')}${btn('No, quedó pendiente', { act: 'attendedPaid', arg: `${event.id}|no` })}<button type="button" class="btn primary" data-act="attendedPaid" data-arg="${event.id}|yes" autofocus>Sí, me pagó</button></div>`;

export { eventDetail, appointmentForm, taskForm, editAppointment, rescheduleForm, cancelQuestion, paidQuestion };
