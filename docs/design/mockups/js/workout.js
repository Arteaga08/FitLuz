import { icon, btn, toast } from './ui.js';
import { finishContent, finishLine } from './progress.js';
import { recordActions } from './records.js';
import { summaryContent } from './summary.js';
import { popup, closePopup } from './popup.js';
import { SET_TYPES, workouts } from './sessions.js';

const columns = `<span class="muted small">Serie</span><span class="muted small">Reps</span><span class="muted small">kg</span><button type="button" class="rer-help small" data-act="rerHelp" aria-expanded="false">RER${icon('question')}</button><span></span>`;

const setRow = ({ label, name, set: [reps, kg, rer, done], work, lastRer = '' }) => {
  const mark = work === undefined ? '' : `data-work="${work}"`;
  const prefill = done ? '' : 'prefill';
  return `
  <button type="button" class="set-no ${typeof label === 'number' ? '' : 'warmup'}" data-act="demo" aria-label="Nota de la ${name}"><span>${label}</span>${icon('note-pencil')}</button>
  <input class="input ${prefill}" ${mark} inputmode="numeric" value="${reps}" aria-label="Repeticiones, ${name}">
  <input class="input ${prefill}" ${mark} inputmode="decimal" value="${kg}" aria-label="Peso en kg, ${name}">
  <input class="input" ${mark} placeholder="${lastRer}" inputmode="numeric" maxlength="1" pattern="[0-5]" value="${rer}" aria-label="RER, ${name}">
  <button type="button" class="btn ${done ? 'done' : ''}" ${mark ? 'data-check' : ''} data-act="set" aria-pressed="${Boolean(done)}" aria-label="Guardar ${name}">${icon('check')}</button>`;
};

const exercise = ({ name, ico, plan, hint, previous, warmups = [], sets, comment, rest, isOwner }) => {
  const finished = sets.every((set) => set[3]);
  const rows = sets.map((set, i) => (set[3] ? set : [previous[i]?.[0] ?? '', previous[i]?.[1] ?? '', '', false]));
  return `
  <section class="ex" data-name="${name}" data-owner="${isOwner ? 1 : ''}" data-done="${finished ? 1 : ''}" data-rest="${rest}" data-previous='${JSON.stringify(previous)}'>
    <div class="row"><span class="ex-icon">${icon(ico)}</span><div class="spacer"><h2>${name}</h2><p class="strong">${plan}</p></div></div>
    ${hint ? `<p class="muted small" style="margin-top:8px">${hint}</p>` : ''}
    <p class="small rer-text" hidden>RER: repeticiones que te quedaban al terminar la serie, de 0 a 5.</p>
    <div class="sets">${columns}
      ${warmups.map((set, i) => setRow({ label: 'Aprox.', name: `serie de aproximación ${i + 1}`, set })).join('')}
      ${rows.map((set, i) => setRow({ label: i + 1, name: `serie ${i + 1}`, set, work: i, lastRer: previous[i]?.[2] })).join('')}
    </div>
    <div class="extra">${btn('Agregar serie', { ico: 'plus', act: 'addSet' })}<button type="button" class="btn ghost" data-act="removeSet" hidden>Quitar serie extra</button></div>
    <div class="progress" aria-live="polite">${finished ? finishLine(previous, sets.map((set) => set.slice(0, 3))) : ''}</div>
    ${comment ? `<div class="coach"><p class="small strong">Comentario de tu nutrióloga</p><p>${comment}</p></div>` : ''}
    <button type="button" class="btn ghost" data-act="demo" style="margin-top:8px">${icon('note-pencil')}Nota del ejercicio</button>
  </section>`;
};

const timer = `
  <div class="timer">
    <button type="button" class="btn ghost" data-act="timer" data-arg="-15" aria-label="Quitar 15 segundos">−15 s</button>
    <div class="clock"><span class="muted small" id="clock-label">Descanso: inicia con ✓</span><output id="clock" aria-label="Descanso">1:30</output></div>
    <button type="button" class="btn ghost" data-act="timer" data-arg="15" aria-label="Sumar 15 segundos">+15 s</button>
  </div>`;

// The owner has no section dock for these views, so her tabs sit on the title line.
const head = (title, tabs = '') => `<div class="log-head">${title}${tabs}</div>`;

// The owner's chosen workout, built from its own sets: warmups and drops stay out of the progress comparison.
// An extra exercise added mid-session has no previous time, so it never counts as progress or as a drop.
const ownerExercise = ({ name, rest, sets, extra = false }) => {
  const counted = sets.filter(([type]) => type === 'working' || type === 'failure');
  const plan = extra ? `Extra de hoy · ${rest} s de descanso` : `${sets.length} series · ${rest} s de descanso`;
  const html = exercise({ isOwner: true, name, ico: 'barbell', rest, plan, previous: extra ? [] : counted.map(([, reps, kg]) => [reps, kg, '']), sets: counted.map(() => ['', '', '', false]) });
  let number = 0;
  const rows = sets.map(([type, reps, kg], i) => {
    const row = { name: `serie ${i + 1}`, set: [reps, kg, '', false] };
    if (type === 'warmup') return setRow({ ...row, label: 'Aprox.' });
    if (type === 'drop') return setRow({ ...row, label: 'Drop' });
    const work = number++;
    return setRow({ ...row, work, label: type === 'failure' ? 'Fallo' : work + 1 });
  });
  return html.replace(/(<div class="sets">)[\s\S]*?(\n    <\/div>\n    <div class="extra">)/, (_, open, close) => `${open}${columns}${rows.join('')}${close}`);
};

const ownerSession = (id) => {
  const workout = workouts.find((w) => w.id === id);
  return `
  <div>
    <button type="button" class="btn ghost back" data-act="logTab" data-arg="list">${icon('caret-left')}Mis entrenamientos</button>
    <div class="log-head"><h2 class="workout-name">${workout.name}</h2>${btn('Editar', { ico: 'pencil-simple', act: 'routine', arg: id })}</div>
    <p class="muted">Martes 8 de diciembre</p>
  </div>
  ${workout.exercises.map(ownerExercise).join('')}
  <div class="wide-btn outlined" id="add-exercise">${btn('Agregar ejercicio', { ico: 'plus', act: 'addExercise' })}</div>
  <div id="summary" aria-live="polite"></div>
  ${timer}`;
};

const today = ({ isOwner }) => `
  <div>
    ${head('<select class="session" aria-label="Sesión de la semana"><option>Hoy · Pierna</option><option>Jueves · Empuje</option><option>Sábado · Tirón</option></select>')}
    <p class="muted">Martes 8 de diciembre</p>
  </div>
  ${exercise({ isOwner, name: 'Sentadilla con barra', ico: 'barbell', plan: '2 de aprox. + 3 × 10 · 45 kg · 90 s', rest: 90, hint: 'Baja hasta donde la rodilla no moleste.', previous: [[10, 40, 3], [10, 45, 2], [8, 45, 1]], warmups: [[10, 20, '', true], [8, 30, '', true]], sets: [[10, 45, 2, true], [10, 45, 2, false], ['', '', '', false]], comment: isOwner ? '' : 'Si vuelve a molestar la rodilla, quédate en 40 kg.' })}
  ${exercise({ isOwner, name: 'Peso muerto rumano', ico: 'barbell', plan: '3 × 12 · 30 kg · 60 s', rest: 60, previous: [[12, 30, 2], [12, 30, 2], [11, 30, 1]], sets: [[12, 30, 2, true], [12, 30, 2, true], [12, 30, 1, true]] })}
  <div id="summary" aria-live="polite"></div>
  ${timer}`;

const empty = (kind) => kind === 'rest'
  ? `<div class="empty">${icon('moon')}<h2>Hoy toca descanso</h2><p class="muted">Si quieres entrenar, elige otra sesión de tu semana.</p>${btn('Elegir sesión', { kind: 'primary' })}</div>`
  : `<div class="empty">${icon('barbell')}<h2>Aún no tienes rutina</h2><p class="muted">En cuanto tu nutrióloga la active, la verás aquí.</p></div>`;

let remaining = 90;
let ticking;
const paint = () => {
  const clock = document.getElementById('clock');
  if (clock) clock.textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
};
const showTimerState = (label, running) => {
  const text = document.getElementById('clock-label');
  if (!text) return;
  text.textContent = label;
  text.closest('.timer').classList.toggle('running', running);
};
const startRest = (seconds) => {
  remaining = seconds;
  clearInterval(ticking);
  showTimerState('Descansando', true);
  paint();
  ticking = setInterval(() => {
    remaining = Math.max(0, remaining - 1);
    paint();
    if (remaining) return;
    clearInterval(ticking);
    showTimerState('Siguiente serie', false);
  }, 1000);
};
// [reps, kg, rer] of the row that ends in this check button.
const rowInputs = (check) => {
  const inputs = [];
  for (let node = check.previousElementSibling; node?.matches('input'); node = node.previousElementSibling) inputs.unshift(node);
  return inputs;
};

const readSection = (section) => {
  const checks = [...section.querySelectorAll('[data-check]')];
  const rows = [...section.querySelectorAll('.sets [data-act="set"]')];
  return {
    previous: JSON.parse(section.dataset.previous),
    current: checks.map((_, i) => [...section.querySelectorAll(`input[data-work="${i}"]`)].map((input) => input.value)),
    all: rows.map((check) => [...rowInputs(check)].map((input) => input.value)),
    finished: rows.every((check) => check.getAttribute('aria-pressed') === 'true'),
  };
};
const allExercises = () => [...document.querySelectorAll('.ex[data-previous]')].map(readSection);
const showSummary = () => popup(summaryContent(allExercises()));
const showDetail = (section, then) => {
  const { name, owner } = section.dataset;
  popup(finishContent({ ...readSection(section), name, isOwner: Boolean(owner) }), then);
};

// The popup opens only when an exercise goes from unfinished to finished, not on later edits.
const paintProgress = (section) => {
  const { previous, current, finished } = readSection(section);
  section.querySelector('.progress').innerHTML = finished ? finishLine(previous, current) : '';
  const complete = allExercises().every((e) => e.finished);
  document.getElementById('summary').innerHTML = complete ? btn('Ver resumen del entrenamiento', { ico: 'flag-checkered', act: 'summary' }) : '';
  const justFinished = finished && !section.dataset.done;
  section.dataset.done = finished ? 1 : '';
  if (justFinished) showDetail(section, complete ? showSummary : undefined);
};

let adding;
let extras = 0;

// Mockup stand-in for the library. The extra exercise lives only in today's session: the routine does not change.
const LIBRARY = ['Sentadilla con barra', 'Peso muerto rumano', 'Zancadas', 'Hip thrust', 'Curl femoral', 'Extensión de cuádriceps', 'Elevación de talones'];
const addExercise = (name) => {
  const holder = document.createElement('div');
  holder.innerHTML = ownerExercise({ name, rest: 60, extra: true, sets: [['working', '', ''], ['working', '', ''], ['working', '', '']] });
  const section = holder.firstElementChild;
  document.getElementById('add-exercise').before(section);
  document.getElementById('summary').innerHTML = '';
  section.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

// Copies reps and kg from the last counted set. Warmups go on top; only counted sets take part in progress.
const appendSet = (section, type) => {
  const work = section.querySelectorAll('[data-check]').length;
  const [reps, kg] = [...section.querySelectorAll(`input[data-work="${work - 1}"]`)].map((input) => input.value);
  const counted = type === 'working' || type === 'failure';
  const label = { warmup: 'Aprox.', drop: 'Drop', failure: 'Fallo' }[type] ?? work + 1;
  const holder = document.createElement('div');
  holder.innerHTML = setRow({ label, name: 'serie extra', set: [reps, kg, '', false], work: counted ? work : undefined });
  const cells = [...holder.children];
  cells.forEach((cell) => { cell.dataset.extra = extras; });
  extras += 1;
  const grid = section.querySelector('.sets');
  if (type === 'warmup') grid.querySelector('.rer-help').nextElementSibling.after(...cells);
  else grid.append(...cells);
  section.querySelector('[data-act="removeSet"]').hidden = false;
  paintProgress(section);
};

const workoutActions = {
  ...recordActions,
  rerHelp: (el) => {
    const text = el.closest('.ex').querySelector('.rer-text');
    text.hidden = !text.hidden;
    el.setAttribute('aria-expanded', !text.hidden);
  },
  set: (el) => {
    const done = el.getAttribute('aria-pressed') !== 'true';
    el.setAttribute('aria-pressed', done);
    el.classList.toggle('done', done);
    if (done) for (let node = el.previousElementSibling; node?.matches('input'); node = node.previousElementSibling) node.classList.remove('prefill');
    paintProgress(el.closest('.ex'));
    if (done) startRest(Number(el.closest('.ex').dataset.rest));
  },
  addSet: (el) => {
    const section = el.closest('.ex');
    if (!section.dataset.owner) return appendSet(section, 'working');
    adding = section;
    popup(`<div class="d-head"><h2 class="spacer">¿Qué serie agregas?</h2></div>
      <div class="d-body">${Object.entries(SET_TYPES).map(([id, label]) => `<button type="button" class="line" data-act="setType" data-arg="${id}">${label}</button>`).join('')}</div>
      <div class="d-foot">${btn('Cancelar', { act: 'closePopup' })}</div>`);
  },
  setType: (el) => { closePopup(); appendSet(adding, el.dataset.arg); },
  addExercise: () => {
    const taken = [...document.querySelectorAll('.ex[data-name]')].map((section) => section.dataset.name);
    popup(`<div class="d-head"><div class="spacer"><h2>¿Qué ejercicio agregas?</h2><p class="small muted">Solo se suma a este entrenamiento; tu rutina no cambia.</p></div></div>
      <div class="d-body">${LIBRARY.filter((name) => !taken.includes(name)).map((name) => `<button type="button" class="line" data-act="pickExercise" data-arg="${name}">${name}</button>`).join('')}</div>
      <div class="d-foot">${btn('Cancelar', { act: 'closePopup' })}</div>`);
  },
  pickExercise: (el) => { closePopup(); addExercise(el.dataset.arg); },
  removeSet: (el) => {
    const section = el.closest('.ex');
    const last = Math.max(...[...section.querySelectorAll('[data-extra]')].map((cell) => Number(cell.dataset.extra)));
    section.querySelectorAll(`[data-extra="${last}"]`).forEach((cell) => cell.remove());
    el.hidden = !section.querySelector('[data-extra]');
    paintProgress(section);
  },
  detail: (el) => showDetail(el.closest('.ex')),
  summary: showSummary,
  closePopup,
  video: (el) => toast(`Se abre WhatsApp con: «Hola, te mando el video de ${el.dataset.arg} del martes 8 de diciembre.»`),
  timer: (el) => { remaining = Math.max(0, remaining + Number(el.dataset.arg)); paint(); },
};

document.addEventListener('focusin', (e) => {
  if (e.target.matches('.sets .input')) requestAnimationFrame(() => e.target.select());
});
document.addEventListener('input', (e) => {
  if (!e.target.matches('.sets .input')) return;
  e.target.classList.remove('prefill');
  paintProgress(e.target.closest('.ex'));
});

export { today, ownerSession, empty, workoutActions };
