import { $, toast, dockItem } from './ui.js';
import { today, empty, workoutActions } from './workout.js';
import { weekView, historyView } from './records.js';
import { mineView } from './mine.js';
import { planView } from './plan.js';

const sections = [['today', 'Hoy', 'barbell'], ['week', 'Semana', 'calendar-blank'], ['history', 'Historial', 'clock-counter-clockwise'], ['plan', 'Mi plan', 'fork-knife'], ['mine', 'Mi resumen', 'user']];
let current = 'today';
let planTab = 'diet';

const render = () => {
  const state = $('#state').value;
  const views = { today: () => (state === 'routine' ? today({ isOwner: false }) : empty(state)), week: () => weekView(), history: () => historyView(), plan: () => planView(planTab), mine: mineView };
  $('#view').innerHTML = `<div class="log">${views[current]()}</div>`;
  $('#dock').innerHTML = sections.map((s) => dockItem(s, current)).join('');
};

const actions = {
  ...workoutActions,
  go: (el) => { current = el.dataset.arg; render(); },
  planTab: (el) => { planTab = el.dataset.arg; render(); },
  demo: () => toast('Es una maqueta: este botón todavía no hace nada.'),
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el) actions[el.dataset.act]?.(el);
});
$('#state').addEventListener('change', render);
render();
