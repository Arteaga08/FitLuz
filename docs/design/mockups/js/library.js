import { $, icon, btn, closeBtn, field, open, toast } from './ui.js';
import { categories, equipment, exercises, foods } from './libraryData.js';
import { templatesView, templateActions, templateInputs } from './templates.js';

const state = { tab: 'exercises', search: '', category: '', gear: '', archived: false, foodSearch: '', termKind: 'categories', renaming: null, draft: null };
const terms = { categories, equipment };

const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const matches = (text, search) => plain(text).includes(plain(search));

const thumb = (photo, big = false) =>
  `<span class="thumb${big ? ' big' : ''}">${photo ? `<img src="${photo}" alt="">` : icon('barbell')}</span>`;
const empty = (ico, title, text) => `<div class="empty">${icon(ico)}<p class="strong">${title}</p><p class="muted small">${text}</p></div>`;
const searchBox = (label, key, value) =>
  `<label class="field spacer search"><input class="input" data-input="${key}" value="${value}" placeholder="${label}" aria-label="${label}"></label>`;
const options = (list, current, all) =>
  `${all ? `<option value="">${all}</option>` : ''}${list.map((t) => `<option ${t.name === current ? 'selected' : ''}>${t.name}</option>`).join('')}`;

const exerciseRows = () => {
  const rows = exercises.filter((e) => (state.archived || e.active) && matches(e.name, state.search)
    && (!state.category || e.category === state.category) && (!state.gear || e.gear === state.gear));
  if (!rows.length) return empty('magnifying-glass', 'No hay ejercicios así', 'Cambia la búsqueda o los filtros.');
  return rows.map((e) => `
    <button type="button" class="line nowrap" data-act="editExercise" data-arg="${e.name}">
      ${thumb(e.photo)}
      <span class="spacer"><span class="strong">${e.name}</span><br><span class="muted small">${e.category} · ${e.gear}</span></span>
      ${e.active ? '' : '<span class="chip">Archivado</span>'}${icon('caret-right')}
    </button>`).join('');
};

const exercisesView = () => `
  <div class="row wrap">
    ${searchBox('Buscar ejercicio', 'search', state.search)}
    <select class="input filter" data-input="category" aria-label="Categoría">${options(categories.filter((c) => c.active), state.category, 'Categorías')}</select>
    <select class="input filter" data-input="gear" aria-label="Equipo">${options(equipment.filter((c) => c.active), state.gear, 'Equipos')}</select>
  </div>
  <div class="row wrap">
    <label class="check"><input type="checkbox" data-input="archived" ${state.archived ? 'checked' : ''}>Ver archivados</label>
    <span class="spacer"></span>
    ${btn('Categorías y equipos', { ico: 'tag', act: 'terms' })}
    ${btn('Nuevo ejercicio', { ico: 'plus', kind: 'primary', act: 'newExercise' })}
  </div>
  <section class="panel" id="rows">${exerciseRows()}</section>`;

const foodRows = () => {
  const rows = foods.filter((f) => matches(f.name, state.foodSearch));
  if (!rows.length) return empty('magnifying-glass', 'No hay alimentos así', 'Agrégalo con "Nuevo alimento".');
  return rows.map((f) => `
    <button type="button" class="line nowrap" data-act="editFood" data-arg="${f.name}">
      <span class="spacer"><span class="strong">${f.name}</span><br><span class="muted small">${f.portion || 'Sin porción habitual'}</span></span>${icon('caret-right')}
    </button>`).join('');
};

const foodsView = () => `
  <div class="row wrap">
    ${searchBox('Buscar alimento', 'foodSearch', state.foodSearch)}
    ${btn('Nuevo alimento', { ico: 'plus', kind: 'primary', act: 'newFood' })}
  </div>
  <section class="panel" id="rows">${foodRows()}</section>`;

const tabs = [['exercises', 'Ejercicios'], ['foods', 'Alimentos'], ['templates', 'Plantillas']];
const views = { exercises: exercisesView, foods: foodsView, templates: templatesView };
const library = () => `
  <div class="stack">
    <div class="tabs flush" role="tablist">${tabs.map(([id, label]) => `<button type="button" role="tab" aria-selected="${id === state.tab}" data-act="libraryTab" data-arg="${id}">${label}</button>`).join('')}</div>
    ${views[state.tab]()}
  </div>`;
const refresh = () => { $('#view').innerHTML = library(); };

const exerciseForm = () => {
  const { draft } = state;
  const isNew = !draft.source;
  return `
  <div class="d-head"><h2 class="spacer">${isNew ? 'Nuevo ejercicio' : 'Editar ejercicio'}</h2>${closeBtn}</div>
  <div class="d-body stack">
    <div class="row photo">
      ${thumb(draft.photo, true)}
      <div class="spacer">
        <div class="row wrap">
          <label class="btn file-btn">${icon('camera')}${draft.photo ? 'Cambiar foto' : 'Elegir foto'}<input type="file" data-input="photo" accept="image/jpeg,image/png,image/webp,image/gif"></label>
          ${draft.photo ? btn('Quitar foto', { kind: 'ghost', act: 'removePhoto' }) : ''}
        </div>
        <p class="muted small">JPG, PNG o WebP de hasta 2 MB, o GIF de hasta 5 MB.</p>
        <p class="error small" id="photoError" role="alert"></p>
      </div>
    </div>
    <div>
      ${field('Nombre', `id="exName" value="${draft.name}" maxlength="80" placeholder="Ej. Sentadilla búlgara"`)}
      <p class="error small" id="nameError" role="alert"></p>
    </div>
    <div class="grid2">
      <label class="field">Categoría<select class="input" id="exCategory">${options(categories.filter((c) => c.active || c.name === draft.category), draft.category)}</select></label>
      <label class="field">Equipo<select class="input" id="exGear">${options(equipment.filter((c) => c.active || c.name === draft.gear), draft.gear)}</select></label>
    </div>
  </div>
  <div class="d-foot">
    ${isNew ? '' : btn(draft.active ? 'Archivar' : 'Restaurar', { kind: 'ghost push', ico: draft.active ? 'archive' : 'arrow-counter-clockwise', act: 'toggleExercise' })}
    ${btn('Cancelar', { act: 'close' })}${btn('Guardar', { kind: 'primary', act: 'saveExercise' })}
  </div>`;
};

const showExercise = (source) => {
  state.draft = source
    ? { ...source, source }
    : { name: '', category: categories[0].name, gear: equipment[0].name, active: true, photo: null, source: null };
  open($('#sheet'), exerciseForm());
};
const keepTyped = () => Object.assign(state.draft, { name: $('#exName').value, category: $('#exCategory').value, gear: $('#exGear').value });

const saveExercise = (message = 'Ejercicio guardado.') => {
  keepTyped();
  const { source, ...values } = state.draft;
  const name = values.name.trim();
  if (!name) return void ($('#nameError').textContent = 'Escribe el nombre del ejercicio.');
  if (exercises.some((e) => e !== source && plain(e.name) === plain(name))) {
    return void ($('#nameError').textContent = 'Ya tienes un ejercicio con ese nombre.');
  }
  if (source) Object.assign(source, values, { name });
  else exercises.push({ ...values, name });
  exercises.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  $('#sheet').close();
  refresh();
  toast(message);
};

const usage = (name) => {
  const key = state.termKind === 'categories' ? 'category' : 'gear';
  const count = exercises.filter((e) => e[key] === name).length;
  return `${count} ${count === 1 ? 'ejercicio' : 'ejercicios'}`;
};

const termRow = (t, i) => (state.renaming === i
  ? `
      <div class="line nowrap">
        <label class="field spacer"><input class="input" id="renameInput" value="${t.name}" maxlength="40" aria-label="Nombre nuevo"></label>
        <button type="button" class="btn ghost icon" data-act="cancelRename" aria-label="Cancelar">${icon('x')}</button>
        <button type="button" class="btn primary icon" data-act="saveRename" aria-label="Guardar nombre">${icon('check')}</button>
      </div>`
  : `
      <div class="line nowrap">
        <span class="spacer"><span class="strong ${t.active ? '' : 'muted'}">${t.name}</span><br><span class="muted small">${usage(t.name)}${t.active ? '' : ' · Archivado'}</span></span>
        <button type="button" class="btn ghost icon" data-act="renameTerm" data-arg="${i}" aria-label="Renombrar ${t.name}">${icon('pencil-simple')}</button>
        <button type="button" class="btn ghost icon" data-act="toggleTerm" data-arg="${i}" aria-label="${t.active ? 'Archivar' : 'Restaurar'} ${t.name}">${icon(t.active ? 'archive' : 'arrow-counter-clockwise')}</button>
      </div>`);

const termsForm = () => `
  <div class="d-head"><h2 class="spacer">Categorías y equipos</h2>${closeBtn}</div>
  <div class="d-body stack terms">
    <div class="seg">${[['categories', 'Categorías'], ['equipment', 'Equipos']].map(([id, l]) => `<button type="button" aria-pressed="${id === state.termKind}" data-act="termKind" data-arg="${id}">${l}</button>`).join('')}</div>
    <div class="row">
      <label class="field spacer"><input class="input" id="termName" maxlength="40" placeholder="${state.termKind === 'categories' ? 'Nueva categoría' : 'Nuevo equipo'}" aria-label="Nombre"></label>
      ${btn('Agregar', { ico: 'plus', act: 'addTerm' })}
    </div>
    <div>${terms[state.termKind].map(termRow).join('')}</div>
  </div>`;
const showTerms = () => open($('#sheet'), termsForm());

const foodForm = (food) => `
  <div class="d-head"><h2 class="spacer">${food ? 'Editar alimento' : 'Nuevo alimento'}</h2>${closeBtn}</div>
  <div class="d-body stack">
    ${field('Nombre', `value="${food?.name ?? ''}" maxlength="80" placeholder="Ej. Frijoles"`)}
    ${field('Porción habitual (opcional)', `value="${food?.portion ?? ''}" maxlength="60" placeholder="Ej. 1/2 taza"`)}
  </div>
  <div class="d-foot">
    ${food ? btn('Borrar', { kind: 'danger push', ico: 'trash', act: 'askDeleteFood', arg: food.name }) : ''}
    ${btn('Cancelar', { act: 'close' })}${btn('Guardar', { kind: 'primary', act: 'saved', arg: 'Alimento guardado.' })}
  </div>`;

const confirmForm = (title, text, act, arg) => `
  <div class="d-head"><h2 class="spacer">${title}</h2></div>
  <div class="d-body"><p class="muted">${text}</p></div>
  <div class="d-foot">${btn('Cancelar', { act: 'close' })}${btn('Borrar', { kind: 'danger', act, arg })}</div>`;

const libraryActions = {
  ...templateActions(refresh, confirmForm),
  libraryTab: (el) => { state.tab = el.dataset.arg; refresh(); },
  newExercise: () => showExercise(null),
  editExercise: (el) => showExercise(exercises.find((e) => e.name === el.dataset.arg)),
  saveExercise: () => saveExercise(),
  toggleExercise: () => {
    state.draft.active = !state.draft.active;
    saveExercise(state.draft.active ? 'Ejercicio restaurado.' : 'Ejercicio archivado.');
  },
  removePhoto: () => { keepTyped(); state.draft.photo = null; open($('#sheet'), exerciseForm()); },
  terms: () => { state.renaming = null; showTerms(); },
  termKind: (el) => { state.termKind = el.dataset.arg; state.renaming = null; showTerms(); },
  renameTerm: (el) => { state.renaming = Number(el.dataset.arg); showTerms(); $('#renameInput').focus(); },
  cancelRename: () => { state.renaming = null; showTerms(); },
  saveRename: () => {
    const list = terms[state.termKind];
    const term = list[state.renaming];
    const name = $('#renameInput').value.trim();
    if (!name) return toast('Escribe el nombre.');
    if (list.some((t) => t !== term && plain(t.name) === plain(name))) return toast('Ya existe uno con ese nombre.');
    const key = state.termKind === 'categories' ? 'category' : 'gear';
    exercises.filter((e) => e[key] === term.name).forEach((e) => { e[key] = name; });
    term.name = name;
    state.renaming = null;
    showTerms();
    refresh();
  },
  addTerm: () => {
    const name = $('#termName').value.trim();
    if (name) terms[state.termKind].push({ name, active: true });
    showTerms();
    refresh();
  },
  toggleTerm: (el) => { const term = terms[state.termKind][el.dataset.arg]; term.active = !term.active; showTerms(); refresh(); },
  newFood: () => open($('#sheet'), foodForm(null)),
  editFood: (el) => open($('#sheet'), foodForm(foods.find((f) => f.name === el.dataset.arg))),
  askDeleteFood: (el) => open($('#confirm'), confirmForm(`¿Borrar ${el.dataset.arg}?`, 'Las dietas que ya lo usan no cambian.', 'deleteFood', el.dataset.arg)),
  deleteFood: (el) => {
    foods.splice(foods.findIndex((f) => f.name === el.dataset.arg), 1);
    $('#confirm').close();
    $('#sheet').close();
    refresh();
    toast('Alimento eliminado.');
  },
};

const pickPhoto = (input) => {
  const file = input.files[0];
  if (!file) return;
  const limit = file.type === 'image/gif' ? 5 : 2;
  if (file.size > limit * 1024 * 1024) return void ($('#photoError').textContent = `La foto pesa más de ${limit} MB. Elige una más ligera.`);
  keepTyped();
  state.draft.photo = URL.createObjectURL(file);
  open($('#sheet'), exerciseForm());
};

// Only the rows are redrawn while typing, so the search box keeps the focus.
document.addEventListener('input', (event) => {
  const el = event.target.closest('[data-input]');
  if (!el) return;
  const key = el.dataset.input;
  if (key === 'photo') return pickPhoto(el);
  if (templateInputs(key, el.value)) return;
  if (!(key in state)) return;
  state[key] = el.type === 'checkbox' ? el.checked : el.value;
  $('#rows').innerHTML = state.tab === 'foods' ? foodRows() : exerciseRows();
});

export { library, libraryActions };
