import { $, icon, closeBtn, toast, open, dockItem } from './ui.js';
import { home, homeActions } from './home.js';
import { patients } from './patients.js';
import { showFile, patientForm } from './file.js';
import { calendar } from './calendar.js';
import { agendaActions } from './agendaActions.js';
import { TODAY } from './agendaData.js';
import { ownerSession, workoutActions } from './workout.js';
import { weekView, historyView } from './records.js';
import { workoutList } from './ownerLog.js';
import { account, settings, accountActions } from './account.js';
import { panelActions } from './settingsPanels.js';
import { routineForm } from './routine.js';
import { library, libraryActions } from './library.js';
import { planActions } from './planFile.js';

const sections = [['home', 'Inicio', 'house'], ['patients', 'Pacientes', 'users'], ['calendar', 'Agenda', 'calendar-blank'], ['log', 'Libreta', 'barbell'], ['library', 'Biblioteca', 'books']];
const subtitles = { home: 'Martes 8 de diciembre', patients: '4 activos', calendar: 'Diciembre de 2026', log: '', library: 'Ejercicios y plantillas' };
let logTab = 'list';
let workoutId = 'legs';
// Week on a laptop, day on a phone.
let calView = globalThis.matchMedia?.('(max-width:760px)').matches ? 'day' : 'week';
let calDay = TODAY;

const logViews = { list: workoutList, session: () => ownerSession(workoutId), week: (tabs) => weekView(tabs, true), history: historyView };
const logScreen = () => `
  <div class="log">
    ${logViews[logTab](`<div class="seg">${[['list', 'Rutinas'], ['week', 'Semana'], ['history', 'Historial']].map(([id, l]) => `<button type="button" aria-pressed="${id === logTab}" data-act="logTab" data-arg="${id}">${l}</button>`).join('')}</div>`)}
  </div>`;
const views = { home, patients, calendar: () => calendar(calView, calDay), log: logScreen, library };

const render = () => {
  const id = location.hash.slice(1) in views ? location.hash.slice(1) : 'home';
  const [, label] = sections.find((s) => s[0] === id);
  $('#title').textContent = id === 'log' ? 'Tu libreta' : label;
  $('#subtitle').textContent = subtitles[id];
  $('#subtitle').hidden = !subtitles[id];
  $('#view').innerHTML = views[id]();
  const items = sections.map((s) => dockItem(s, id));
  const fab = `<button type="button" class="fab" data-act="plus" aria-label="Agregar">${icon('plus')}</button>`;
  $('#dock').innerHTML = `<div class="side">${items.slice(0, 2).join('')}</div>${fab}<div class="side">${items.slice(2).join('')}</div>`;
};

const closeAll = () => document.querySelectorAll('dialog[open]').forEach((d) => d.close());
const go = (id) => { closeAll(); location.hash = id; render(); };
const sheet = (html) => { $('#plus').close(); $('#account').close(); open($('#sheet'), html); };

const choice = (act, ico, title, text, arg = '') =>
  `<button type="button" class="choice" data-act="${act}" data-arg="${arg}">${icon(ico)}<span><span class="strong">${title}</span><br><span class="muted small">${text}</span></span></button>`;
const plusMenu = () => `
  <div class="d-head"><h2 class="spacer">Agregar</h2>${closeBtn}</div>
  <div class="d-body">
    ${choice('newAppointment', 'calendar-plus', 'Nueva cita', 'Con un paciente, con hora y cuota')}
    ${choice('newTask', 'check-square', 'Nuevo pendiente', 'Algo que no se te debe pasar')}
    ${choice('newPatient', 'user-plus', 'Nuevo paciente', 'Se abre su expediente al guardar')}
    ${choice('go', 'barbell', 'Empezar entrenamiento', 'Elige tu rutina; hoy tocan Pierna y Brazo', 'log')}
  </div>`;

const actions = {
  ...workoutActions,
  ...libraryActions,
  ...planActions,
  ...accountActions,
  ...panelActions,
  ...homeActions(() => render()),
  ...agendaActions({ sheet: (html) => sheet(html), refresh: () => render() }),
  calDay: (el) => { calDay = Number(el.dataset.arg); calView = 'day'; render(); },
  calToday: () => { calDay = TODAY; render(); },
  go: (el) => { logTab = 'list'; go(el.dataset.arg); },
  plus: () => open($('#plus'), plusMenu()),
  account: () => open($('#account'), account()),
  settings: () => sheet(settings()),
  close: (el) => el.closest('dialog').close(),
  file: (el) => { $('#sheet').close(); showFile($('#file'), el.dataset.arg); },
  newPatient: () => sheet(patientForm()),
  created: () => { $('#sheet').close(); showFile($('#file'), 'data'); toast('Paciente guardado.'); },
  saved: (el) => { $('#sheet').close(); toast(el.dataset.arg); },
  logTab: (el) => { logTab = el.dataset.arg; render(); },
  calView: (el) => { calView = el.dataset.arg; render(); },
  routine: (el) => sheet(routineForm(el.dataset.arg)),
  start: (el) => { workoutId = el.dataset.arg; logTab = 'session'; render(); scrollTo(0, 0); },
  toggleDay: (el) => el.setAttribute('aria-pressed', el.getAttribute('aria-pressed') !== 'true'),
  demo: () => toast('Es una maqueta: este botón todavía no hace nada.'),
};

document.addEventListener('click', (e) => {
  if (e.target instanceof HTMLDialogElement) return e.target.close();
  const el = e.target.closest('[data-act]');
  if (el) actions[el.dataset.act]?.(el);
});
addEventListener('hashchange', render);
render();
