import { $, icon, btn, closeBtn, field, open, toast } from './ui.js';
import { exercises, foods, routines, diets } from './libraryData.js';
import { SET_TYPES, DAYS } from './sessions.js';

const state = { kind: 'routine', search: '', draft: null, source: null, day: 0, picking: '', frame: null };
const store = () => (state.kind === 'routine' ? routines : diets);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const summary = (template) => {
  const days = Object.values(template.days);
  const inner = state.kind === 'routine'
    ? plural(days.reduce((total, d) => total + d.moves.length, 0), 'ejercicio', 'ejercicios')
    : plural(days.reduce((total, d) => total + d.meals.length, 0), 'comida', 'comidas');
  return `${plural(days.length, 'día', 'días')} · ${inner}`;
};

const rows = () => {
  const list = store().filter((t) => t.name.toLowerCase().includes(state.search.toLowerCase()));
  if (!list.length) return `<div class="empty">${icon('clipboard-text')}<p class="strong">No hay plantillas</p><p class="muted small">Crea una para reutilizarla en tus planes.</p></div>`;
  return list.map((t) => `
    <button type="button" class="line nowrap" data-act="editTemplate" data-arg="${t.name}">
      <span class="spacer"><span class="strong">${t.name}</span><br><span class="muted small">${summary(t)}</span></span>${icon('caret-right')}
    </button>`).join('');
};

const templatesView = () => `
  <div class="row wrap">
    <div class="seg">${[['routine', 'Rutina'], ['diet', 'Dieta']].map(([id, l]) => `<button type="button" aria-pressed="${id === state.kind}" data-act="templateKind" data-arg="${id}">${l}</button>`).join('')}</div>
    <label class="field spacer search centered"><input class="input" data-input="templateSearch" value="${state.search}" placeholder="Buscar plantilla" aria-label="Buscar plantilla"></label>
    ${btn('Nueva plantilla', { ico: 'plus', kind: 'primary', act: 'newTemplate' })}
  </div>
  <section class="panel" id="rows">${rows()}</section>`;

const setLine = (set, m, i) => `
  <select class="input" data-input="set.${m}.${i}.type" aria-label="Tipo de la serie ${i + 1}">${Object.entries(SET_TYPES).map(([id, label]) => `<option value="${id}" ${id === set.type ? 'selected' : ''}>${label}</option>`).join('')}</select>
  <input class="input" data-input="set.${m}.${i}.reps" value="${set.reps}" maxlength="20" aria-label="Repeticiones, serie ${i + 1}">
  <input class="input" data-input="set.${m}.${i}.load" value="${set.load}" maxlength="30" aria-label="Peso, serie ${i + 1}">
  <button type="button" class="btn ghost icon" data-act="removeSet" data-arg="${m}.${i}" aria-label="Quitar serie ${i + 1}">${icon('x')}</button>`;

const moveBlock = (move, m) => {
  const archived = exercises.find((e) => e.name === move.name)?.active === false;
  return `
  <div class="block">
    <div class="row"><p class="strong spacer">${move.name} ${archived ? '<span class="chip">Archivado</span>' : ''}</p>
      <button type="button" class="btn ghost icon" data-act="removeMove" data-arg="${m}" aria-label="Quitar ${move.name}">${icon('trash')}</button></div>
    <div class="set-lines"><span class="muted small">Tipo</span><span class="muted small">Reps</span><span class="muted small">Peso</span><span></span>${move.series.map((s, i) => setLine(s, m, i)).join('')}</div>
    <div class="wide-btn">${btn('Agregar serie', { ico: 'plus', act: 'addSet', arg: m })}</div>
    <div class="grid2 extra-fields">
      <label class="field">Descanso (segundos)<input class="input" data-input="move.${m}.rest" value="${move.rest ?? ''}" inputmode="numeric" placeholder="Opcional"></label>
      <label class="field">Nota<input class="input" data-input="move.${m}.notes" value="${move.notes}" maxlength="300" placeholder="Opcional"></label>
    </div>
  </div>`;
};

const routineDay = (day) => `
  ${field('Título del día', `data-input="dayTitle" value="${day.title}" maxlength="60" placeholder="Ej. Pierna"`)}
  <div>${day.moves.map(moveBlock).join('') || '<p class="muted small day-empty">Todavía no hay ejercicios en este día.</p>'}</div>
  <div class="wide-btn outlined">${btn('Agregar ejercicio', { ico: 'plus', act: 'pickMove' })}</div>`;

const mealBlock = (meal, m) => `
  <div class="block">
    <div class="row">
      <label class="field spacer"><input class="input" data-input="meal.${m}.name" value="${meal.name}" maxlength="40" aria-label="Nombre de la comida" placeholder="Ej. Colación"></label>
      <button type="button" class="btn ghost icon" data-act="removeMeal" data-arg="${m}" aria-label="Quitar comida">${icon('trash')}</button>
    </div>
    <div class="food-lines">
      <span class="muted small">Alimento</span><span class="muted small">Porción</span><span></span>
      ${meal.items.map((item, i) => `
        <input class="input" list="foodList" data-input="item.${m}.${i}.food" value="${item.food}" maxlength="80" aria-label="Alimento ${i + 1}" placeholder="Escribe para buscar">
        <input class="input" data-input="item.${m}.${i}.portion" value="${item.portion}" maxlength="60" aria-label="Porción ${i + 1}">
        <button type="button" class="btn ghost icon" data-act="removeItem" data-arg="${m}.${i}" aria-label="Quitar alimento ${i + 1}">${icon('x')}</button>`).join('')}
    </div>
    <div class="wide-btn">${btn('Agregar alimento', { ico: 'plus', act: 'addItem', arg: m })}</div>
    <label class="field extra-fields">Nota<input class="input" data-input="meal.${m}.notes" value="${meal.notes}" maxlength="300" placeholder="Opcional"></label>
  </div>`;

const dietDay = (day) => `
  <div>${day.meals.map(mealBlock).join('') || '<p class="muted small day-empty">Todavía no hay comidas en este día.</p>'}</div>
  <div class="wide-btn outlined">${btn('Agregar comida', { ico: 'plus', act: 'addMeal' })}</div>
  ${`<label class="field">Notas de la dieta<textarea class="input" rows="3" data-input="dietNotes" maxlength="1000">${state.draft.notes}</textarea></label>`}
  <datalist id="foodList">${foods.map((f) => `<option value="${f.name}">${f.portion}</option>`).join('')}</datalist>`;

const emptyDay = () => (state.kind === 'routine' ? { title: '', moves: [] } : { meals: [] });
const currentDay = () => state.draft.days[state.day] ?? emptyDay();
// A day only exists in the template once something is written in it.
const ownDay = () => (state.draft.days[state.day] ??= emptyDay());

// Days of the week and what the chosen one holds: shared by the template editor and the plan editor.
const dayArea = () => `
    <fieldset class="days"><legend>Día de la semana</legend>${DAYS.map((d, i) => `<button type="button" class="day ${state.draft.days[i] ? 'filled' : ''}" data-act="templateDay" data-arg="${i}" aria-label="${d}${state.draft.days[i] ? ', con contenido' : ''}" aria-pressed="${i === state.day}">${d.slice(0, 3)}</button>`).join('')}</fieldset>
    <div class="row"><h3 class="spacer">${DAYS[state.day]}</h3>${state.draft.days[state.day] ? btn('Vaciar este día', { kind: 'ghost', ico: 'eraser', act: 'clearDay' }) : ''}</div>
    ${state.kind === 'routine' ? routineDay(currentDay()) : dietDay(currentDay())}`;

const templateEditor = () => `
  <div class="d-head"><h2 class="spacer">${state.source ? 'Editar' : 'Nueva'} plantilla de ${state.kind === 'routine' ? 'rutina' : 'dieta'}</h2>${closeBtn}</div>
  <div class="d-body stack">
    <div>${field('Nombre', `data-input="templateName" value="${state.draft.name}" maxlength="80" placeholder="Ej. Fuerza 3 días"`)}<p class="error small" id="templateError" role="alert"></p></div>
    ${dayArea()}
  </div>
  <div class="d-foot">
    ${state.source ? btn('Borrar', { kind: 'danger push', ico: 'trash', act: 'askDeleteTemplate' }) : ''}
    ${btn('Cancelar', { act: 'close' })}${btn('Guardar plantilla', { kind: 'primary', act: 'saveTemplate' })}
  </div>`;

const editor = () => (state.frame ? state.frame(dayArea()) : templateEditor());

const redraw = () => {
  const scroll = $('#editor .d-body')?.scrollTop ?? 0;
  open($('#editor'), editor());
  $('#editor .d-body').scrollTop = scroll;
};

const firstDay = () => Number(Object.keys(state.draft.days)[0] ?? 0);

// The plan editor brings its own header and footer around the same days.
const editDays = (kind, section, frame) => {
  const changed = state.draft !== section;
  Object.assign(state, { kind, draft: section, source: null, frame });
  if (changed) state.day = firstDay();
  redraw();
};

const show = (source) => {
  state.frame = null;
  state.source = source;
  state.draft = source ? structuredClone(source) : { name: '', days: {}, notes: '' };
  state.day = firstDay();
  redraw();
};

const picker = () => `
  <div class="d-head"><h2 class="spacer">Agregar ejercicio</h2>${closeBtn}</div>
  <div class="d-body">
    <label class="field"><input class="input" data-input="picking" placeholder="Buscar ejercicio" aria-label="Buscar ejercicio"></label>
    <div id="pickRows">${pickRows()}</div>
  </div>`;
// Archived exercises are never offered.
const pickRows = () => exercises.filter((e) => e.active && e.name.toLowerCase().includes(state.picking.toLowerCase())).map((e) => `
  <button type="button" class="line nowrap" data-act="addMove" data-arg="${e.name}">
    <span class="thumb">${e.photo ? `<img src="${e.photo}" alt="">` : icon('barbell')}</span>
    <span class="spacer"><span class="strong">${e.name}</span><br><span class="muted small">${e.category} · ${e.gear}</span></span>${icon('plus')}
  </button>`).join('') || '<p class="muted small">No hay ejercicios con ese nombre.</p>';

// Returns true when the input belongs to this module.
const templateInputs = (key, value) => {
  if (key === 'templateSearch') { state.search = value; $('#rows').innerHTML = rows(); return true; }
  if (key === 'picking') { state.picking = value; $('#pickRows').innerHTML = pickRows(); return true; }
  const [scope, first, second, third] = key.split('.');
  if (scope === 'templateName') state.draft.name = value;
  else if (scope === 'dayTitle') ownDay().title = value;
  else if (scope === 'dietNotes') state.draft.notes = value;
  else if (scope === 'set') ownDay().moves[first].series[second][third] = value;
  else if (scope === 'move') ownDay().moves[first][second] = value;
  else if (scope === 'meal') ownDay().meals[first][second] = value;
  else if (scope === 'item') ownDay().meals[first].items[second][third] = value;
  else return false;
  return true;
};

const templateActions = (refresh, confirmForm) => ({
  templateKind: (el) => { state.kind = el.dataset.arg; state.search = ''; refresh(); },
  newTemplate: () => show(null),
  editTemplate: (el) => show(store().find((t) => t.name === el.dataset.arg)),
  templateDay: (el) => { state.day = Number(el.dataset.arg); redraw(); },
  clearDay: () => { delete state.draft.days[state.day]; redraw(); },
  pickMove: () => { state.picking = ''; open($('#sheet'), picker()); },
  addMove: (el) => {
    ownDay().moves.push({ name: el.dataset.arg, rest: null, notes: '', series: [{ type: 'working', reps: '', load: '' }] });
    $('#sheet').close();
    redraw();
  },
  removeMove: (el) => { ownDay().moves.splice(el.dataset.arg, 1); redraw(); },
  addSet: (el) => {
    const { series } = ownDay().moves[el.dataset.arg];
    series.push({ ...(series.at(-1) ?? { type: 'working', reps: '', load: '' }) });
    redraw();
  },
  removeSet: (el) => {
    const [m, i] = el.dataset.arg.split('.').map(Number);
    const { series } = ownDay().moves[m];
    if (series.length === 1) return toast('Cada ejercicio necesita al menos una serie.');
    series.splice(i, 1);
    redraw();
  },
  addMeal: () => { ownDay().meals.push({ name: '', notes: '', items: [{ food: '', portion: '' }] }); redraw(); },
  removeMeal: (el) => { ownDay().meals.splice(el.dataset.arg, 1); redraw(); },
  addItem: (el) => { ownDay().meals[el.dataset.arg].items.push({ food: '', portion: '' }); redraw(); },
  removeItem: (el) => {
    const [m, i] = el.dataset.arg.split('.').map(Number);
    ownDay().meals[m].items.splice(i, 1);
    redraw();
  },
  saveTemplate: () => {
    const name = state.draft.name.trim();
    if (!name) return void ($('#templateError').textContent = 'Ponle un nombre a la plantilla.');
    if (store().some((t) => t !== state.source && t.name.toLowerCase() === name.toLowerCase())) {
      return void ($('#templateError').textContent = 'Ya tienes una plantilla con ese nombre.');
    }
    if (state.source) Object.assign(state.source, state.draft, { name });
    else store().push({ ...state.draft, name });
    $('#editor').close();
    refresh();
    toast('Plantilla guardada.');
  },
  askDeleteTemplate: () => open($('#confirm'), confirmForm(`¿Borrar ${state.source.name}?`, 'Los planes que ya la usaron no cambian.', 'deleteTemplate', '')),
  deleteTemplate: () => {
    store().splice(store().indexOf(state.source), 1);
    $('#confirm').close();
    $('#editor').close();
    refresh();
    toast('Plantilla eliminada.');
  },
});

export { templatesView, templateActions, templateInputs, editDays };
