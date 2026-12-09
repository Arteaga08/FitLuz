import { icon, btn, closeBtn, field } from './ui.js';
import { monthView } from './month.js';

const days = ['Lun 7', 'Mar 8', 'Mié 9', 'Jue 10', 'Vie 11', 'Sáb 12'];
const hours = ['09:00', '10:00', '11:00', '12:00', '13:00', '16:00', '17:00', '18:00'];
const violet = 'oklch(74% .155 298)';
const cyan = 'oklch(75% .13 220)';
const amber = 'oklch(80% .13 70)';
// [day, hour, name, label, colour, state class, state text, icon]
const events = [
  [0, '10:00', 'Jorge Díaz', 'Seguimiento', cyan, 'bad', 'No asistió', 'x-circle'],
  [1, '09:00', 'Ana López', 'Seguimiento', cyan, '', 'Atendida', 'check'],
  [1, '11:00', 'Carlos Ruiz', '11:30 · Primera', violet, '', 'Confirmada', 'check-circle'],
  [1, '12:00', 'Plan de Carlos', 'Pendiente', amber, '', 'Por hacer', 'square'],
  [1, '17:00', 'Marta Gil', 'Actualizar dieta', amber, 'warn', 'Por confirmar', 'clock'],
  [2, '10:00', 'Luis Peña', 'Primera consulta', violet, '', 'Confirmada', 'check-circle'],
  [3, '16:00', 'Sofía Mena', 'Seguimiento', cyan, 'warn', 'Por confirmar', 'clock'],
  [4, '09:00', 'Iván Soto', 'Actualizar rutina', violet, 'bad', 'Cancelada', 'prohibit'],
];

const eventBtn = ([, , name, label, color, cls, state, ico]) =>
  `<button type="button" class="ev ${cls}" style="--tag:${color}" data-act="event" data-arg="${name}"><b>${icon(ico)}${name}</b>${label}<br>${state}</button>`;

const weekGrid = () => `
  <div class="week">
    <div class="day-h"></div>${days.map((d, i) => `<div class="day-h ${i === 1 ? 'today' : ''}">${d}${i === 1 ? ' · Hoy' : ''}</div>`).join('')}
    ${hours.map((h) => `<div class="hour">${h}</div>${days.map((d, i) => {
      const ev = events.find((e) => e[0] === i && e[1] === h);
      const past = i === 0;
      return `<div class="cell">${ev ? eventBtn(ev) : `<button type="button" class="slot" data-act="newAppointment" ${past ? 'disabled' : ''} aria-label="Nueva cita, ${d} ${h}"></button>`}</div>`;
    }).join('')}`).join('')}
  </div>`;

const dayList = (mode = '') => `
  <section class="panel day-list ${mode}"><header><h2>Martes 8</h2></header><div class="stack" style="gap:8px">${events.filter((e) => e[0] === 1).map((e) => `<div class="row"><span class="time-col">${e[1]}</span>${eventBtn(e)}</div>`).join('')}</div></section>`;

const views = [['day', 'Día'], ['week', 'Semana'], ['month', 'Mes']];
const ranges = { day: 'Martes 8 de diciembre', week: '7 al 12 de diciembre', month: 'Diciembre de 2026' };

const calendar = (view = 'week') => `
<div class="stack">
  <div class="row wrap">
    ${btn('Hoy')}${btn('', { kind: 'ghost icon', ico: 'caret-left' }).replace('<button', '<button aria-label="Anterior"')}${btn('', { kind: 'ghost icon', ico: 'caret-right' }).replace('<button', '<button aria-label="Siguiente"')}
    <h2>${ranges[view]}</h2><span class="spacer"></span>
    <div class="seg">${views.map(([id, label]) => `<button type="button" aria-pressed="${id === view}" data-act="calView" data-arg="${id}">${label}</button>`).join('')}</div>
  </div>
  ${view === 'month' ? monthView(events) : view === 'day' ? dayList('only') : weekGrid() + dayList()}
</div>`;

const hasStarted = (day, hour) => day === 0 || (day === 1 && hour <= '11:00');

const statusActions = (state, started) => {
  const visit = started ? btn('Atendida', { act: 'attended' }) + btn('No asistió') : '';
  const reschedule = btn('Reagendar', { ico: 'calendar' });
  const open = visit + reschedule + btn('Cancelar cita', { kind: 'danger' });
  const reopen = btn('Volver a confirmada', { ico: 'arrow-counter-clockwise' });
  if (state === 'Por confirmar') return btn('Confirmar', { kind: 'primary', ico: 'check' }) + open;
  if (state === 'Confirmada') return open;
  if (state === 'Atendida') return reopen;
  return reopen + reschedule;
};

const eventDetail = (name) => {
  const [day, hour, , label, color, cls, state, ico] = events.find((e) => e[2] === name);
  const isTask = state === 'Por hacer';
  return `
  <div class="d-head"><div class="spacer"><h2>${name}</h2><p class="muted">${days[day]} de diciembre, ${hour}</p></div>${closeBtn}</div>
  <div class="d-body">
    <div class="row wrap" style="gap:6px;margin-bottom:14px"><span class="chip"><span class="dot" style="--tag:${color}"></span>${label}</span><span class="chip ${cls}">${icon(ico)}${state}</span>${isTask ? '' : '<span class="chip">$700</span>'}</div>
    <div class="row wrap" style="gap:8px">${isTask
      ? btn('Marcar hecho', { kind: 'primary', ico: 'check', act: 'saved', arg: 'Pendiente hecho.' })
      : statusActions(state, hasStarted(day, hour))}</div>
  </div>
  <div class="d-foot">${btn('Editar', { kind: 'ghost', ico: 'pencil-simple' })}${isTask ? '' : btn('WhatsApp', { ico: 'whatsapp-logo' }) + btn('Ver expediente', { act: 'file', arg: 'follow' })}</div>`;
};

const paidQuestion = () => `
  <div class="d-head"><h2 class="spacer">¿Te pagó la consulta?</h2>${closeBtn}</div>
  <div class="d-body"><p>La cita queda como atendida. Cuota: $700.</p></div>
  <div class="d-foot">${btn('No, quedó pendiente', { act: 'saved', arg: 'Atendida. Quedó pendiente de pago.' })}<button type="button" class="btn primary" data-act="saved" data-arg="Atendida y pagada." autofocus>Sí, me pagó</button></div>`;

const eventForm = (kind) => `
  <div class="d-head"><h2 class="spacer">${kind === 'task' ? 'Nuevo pendiente' : 'Nueva cita'}</h2>${closeBtn}</div>
  <div class="d-body"><div class="grid2">
    ${kind === 'task' ? field('Qué hay que hacer') + field('Paciente (opcional)', 'placeholder="Buscar"') : field('Paciente', 'placeholder="Buscar por nombre"')}
    <label class="field">Etiqueta<select class="input"><option>Seguimiento</option><option>Primera consulta</option><option>Pendiente</option></select></label>
    ${field('Día', 'type="date" value="2026-12-10"')}${field('Hora', 'type="time" value="10:00"')}
    ${kind === 'task' ? '' : field('Cuota', 'value="700" inputmode="numeric"')}
  </div></div>
  <div class="d-foot">${btn('Cancelar', { act: 'close' })}${btn('Guardar', { kind: 'primary', act: 'saved', arg: kind === 'task' ? 'Pendiente guardado.' : 'Cita guardada.' })}</div>`;

export { calendar, eventDetail, paidQuestion, eventForm };
