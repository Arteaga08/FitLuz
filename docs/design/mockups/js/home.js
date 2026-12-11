import { $, icon, btn, closeBtn, toast, open } from './ui.js';

const STATES = {
  pending: ['Por confirmar', 'clock', 'warn'],
  confirmed: ['Confirmada', 'check-circle', ''],
  attended: ['Atendida', 'check', 'ok'],
};

const appointments = [
  { time: '09:00', name: 'Ana López', label: 'Seguimiento', color: '#16A34A', state: 'attended' },
  { time: '11:30', name: 'Carlos Ruiz', label: 'Primera consulta', color: '#2563EB', state: 'confirmed' },
  { time: '17:00', name: 'Marta Gil', label: 'Actualizar dieta', color: '#EA580C', state: 'pending', noPhone: true },
];
const tasks = [
  { title: 'Preparar plan de Carlos', time: '12:30', done: false },
  { title: 'Mandar dieta a Luis', time: 'Todo el día', done: false },
];
let empty = false;
let failPayment = false;
let errors = {}; // appointment index -> message next to its actions
let redraw = () => {};

const chip = (state) => `<span class="chip ${STATES[state][2]}">${icon(STATES[state][1])}${STATES[state][0]}</span>`;

const actionsOf = (a, i) => {
  const record = btn('Ver expediente', { kind: 'ghost', act: 'file', arg: 'follow' });
  if (a.state === 'attended') return record;
  const main = a.state === 'pending'
    ? btn('Confirmar', { kind: 'primary', act: 'homeConfirm', arg: i })
    : btn('Atendida', { ico: 'check', act: 'homeAttended', arg: i });
  return main + btn('WhatsApp', { ico: 'whatsapp-logo', kind: 'ghost', act: 'homeWhatsapp', arg: i }) + record;
};

const appointment = (a, i) => `
  <div class="line">
    <span class="time-col">${a.time}</span>
    <div class="spacer"><div class="strong">${a.name}</div>
      <div class="muted small row" style="gap:6px"><span class="dot" style="--tag:${a.color}"></span>${a.label}</div></div>
    ${chip(a.state)}
    <div class="row wrap" style="gap:6px;width:100%;padding-left:66px">${actionsOf(a, i)}
      ${errors[i] ? `<p class="error small" role="alert" style="width:100%">${errors[i]}</p>` : ''}</div>
  </div>`;

const none = (text) => `<p class="muted" style="padding:10px 0">${text}</p>`;

const task = (t, i) => `<label class="line task"><input type="checkbox" data-act="homeTask" data-arg="${i}" ${t.done ? 'checked' : ''}><span class="spacer">${t.title}</span><span class="muted small">${t.time}</span></label>`;

const renew = `
  <button type="button" class="line" data-act="file" data-arg="plans"><span class="spacer"><span class="strong">Ana López</span><br><span class="muted small">Termina el 12 de diciembre</span></span><span class="chip warn">${icon('clock')}En 4 días</span></button>
  <button type="button" class="line" data-act="file" data-arg="plans"><span class="spacer"><span class="strong">Jorge Díaz</span><br><span class="muted small">Terminó el 5 de diciembre</span></span><span class="chip bad">${icon('warning')}Vencido</span></button>`;

const unpaid = (name, date) => `<button type="button" class="line" data-act="file" data-arg="visits"><span class="spacer"><span class="strong">${name}</span><br><span class="muted small">Consulta del ${date}</span></span><span class="strong">$700</span></button>`;

const home = () => `
<div class="cols">
  <div class="stack">
    <section class="panel">
      <header><h2>Citas de hoy</h2><span class="muted small">${empty ? '' : `${appointments.length} citas`}</span></header>
      ${empty ? none('Hoy no tienes citas.') : appointments.map(appointment).join('')}
    </section>
  </div>
  <div class="stack">
    <section class="panel">
      <header><h2>Pendientes de hoy</h2></header>
      ${empty ? none('No tienes pendientes para hoy.') : tasks.map(task).join('')}
    </section>
    <section class="panel">
      <header><h2>Planes por renovar</h2></header>
      ${empty ? none('Ningún plan está por terminar.') : renew}
    </section>
    ${empty ? '' : `<section class="panel">
      <header><h2 class="spacer">Sin pagar</h2><span class="strong">$1,400</span></header>
      ${unpaid('Marta Gil', '1 de diciembre')}${unpaid('Jorge Díaz', '24 de noviembre')}
    </section>`}
  </div>
</div>
<div class="mock-only">Solo maqueta:
  <label><input type="checkbox" data-act="homeEmpty" ${empty ? 'checked' : ''}> Inicio vacío</label>
  <label><input type="checkbox" data-act="homeFail" ${failPayment ? 'checked' : ''}> El pago falla</label>
</div>`;

const attend = (i, message) => {
  appointments[i].state = 'attended';
  $('#confirm').close();
  redraw();
  toast(message);
};

const homeActions = (refresh) => {
  redraw = refresh;
  return {
    homeEmpty: () => { empty = !empty; redraw(); },
    homeFail: () => { failPayment = !failPayment; redraw(); },
    homeTask: (el) => { const t = tasks[el.dataset.arg]; t.done = el.checked; toast(t.done ? 'Pendiente hecho.' : 'Volvió a por hacer.'); },
    homeConfirm: (el) => { const i = el.dataset.arg; appointments[i].state = 'confirmed'; delete errors[i]; redraw(); toast('Cita confirmada.'); },
    homeWhatsapp: (el) => {
      const i = el.dataset.arg;
      if (!appointments[i].noPhone) return toast('Se abre WhatsApp con tu mensaje.');
      errors[i] = 'Este paciente no tiene teléfono.';
      redraw();
    },
    homeAttended: (el) => open($('#confirm'), `
      <div class="d-head"><div class="spacer"><h2>¿Te pagó la consulta?</h2><p class="muted small">${appointments[el.dataset.arg].name} · $700</p></div>${closeBtn}</div>
      <div class="d-foot">${btn('No, quedó pendiente', { act: 'homeNoPaid', arg: el.dataset.arg })}${btn('Sí, me pagó', { kind: 'primary', act: 'homePaid', arg: el.dataset.arg })}</div>`),
    homeNoPaid: (el) => attend(el.dataset.arg, 'Atendida. Quedó pendiente de pago.'),
    homePaid: (el) => {
      const i = el.dataset.arg;
      if (!failPayment) return attend(i, 'Atendida y pagada.');
      appointments[i].state = 'attended';
      redraw();
      $('#confirm .d-foot').innerHTML = `<p class="error small spacer" role="alert">La cita quedó atendida, pero no pudimos marcar el pago.</p>${btn('Cerrar', { act: 'close' })}${btn('Reintentar el pago', { kind: 'primary', act: 'homeRetry', arg: i })}`;
    },
    homeRetry: (el) => attend(el.dataset.arg, 'Pago marcado.'),
  };
};

export { home, homeActions };
