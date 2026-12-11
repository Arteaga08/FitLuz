import { $, icon, btn, open, toast } from './ui.js';
import { showFile } from './file.js';
import { editDays } from './templates.js';
import { samplePlans } from './planData.js';
import { planViewer, planEditor, planForm, confirmPlan } from './planDialogs.js';

const TODAY = '2026-12-08';
const state = { plans: null, draft: null, section: 'routine', viewing: null, copying: null, expired: false };
// Loaded on first use: planData reads the library mockup, which this module is imported before.
const plans = () => (state.plans ??= samplePlans());
const find = (id) => plans().find((p) => p.id === id);

const day = (iso, year = false) => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}) }).format(new Date(`${iso}T12:00`));
const range = (p) => `${day(p.start)} al ${day(p.end)}`;

// The label hides when the card is narrow, so the actions stay beside the text.
const action = (label, options) => btn(`<span class="lbl">${label}</span>`, options);

const activeCard = (p) => {
  const expired = state.expired || p.end < TODAY;
  const chip = expired ? `<span class="chip warn">${icon('warning')}Activo, ya venció</span>` : `<span class="chip ok">${icon('check')}Activo</span>`;
  return `
  <div class="plan-card plan-row"><div class="spacer"><div class="row wrap plan-name"><h3>${p.title}</h3>${chip}</div><p class="muted small">${range(p)}</p></div>
    ${action('Editar', { ico: 'pencil-simple', act: 'planEdit', arg: p.id })}${action('PDF', { ico: 'file-pdf', act: 'planPdf' })}${action('Compartir', { ico: 'share-network', act: 'planShare' })}</div>`;
};

const draftRow = (p) => `
  <div class="line plan-row"><span class="spacer"><span class="strong">${p.title}</span><br><span class="muted small">${range(p)}</span></span>
    ${action('Editar', { kind: 'ghost', ico: 'pencil-simple', act: 'planEdit', arg: p.id })}${btn('Activar', { act: 'planAskActivate', arg: p.id })}
    <button type="button" class="btn ghost icon" data-act="planAskDelete" data-arg="${p.id}" aria-label="Borrar ${p.title}">${icon('trash')}</button></div>`;

const pastRow = (p) => `
  <button type="button" class="line nowrap" data-act="planView" data-arg="${p.id}">
    <span class="spacer"><span class="strong">${p.title}</span><br><span class="muted small">${range(p)}</span></span>${icon('caret-right')}</button>`;

// Not part of the app: lets the reviewer see the other states.
const reviewer = () => `
  <p class="muted small reviewer">Solo maqueta:
    ${btn('Sin planes', { kind: 'ghost', act: 'planDemo', arg: 'empty' })}${btn('Plan vencido', { kind: 'ghost', act: 'planDemo', arg: 'expired' })}${btn('Restaurar', { kind: 'ghost', act: 'planDemo', arg: 'reset' })}</p>`;

const plansTab = () => {
  const by = (status) => plans().filter((p) => p.status === status);
  if (!plans().length) {
    return `<div class="empty">${icon('clipboard-text')}<p class="strong">Todavía no tiene planes</p><p class="muted small">Un plan junta su rutina y su dieta.</p>${btn('Crear el primero', { kind: 'primary', ico: 'plus', act: 'planNew' })}</div>${reviewer()}`;
  }
  const [active] = by('active');
  const drafts = by('draft');
  const past = by('archived');
  return `<div class="plan-tab">
    <div class="row wrap plan-top">${btn('Nuevo plan', { kind: 'primary', ico: 'plus', act: 'planNew' })}<span class="spacer"></span>${btn('Duplicar anterior', { ico: 'copy', act: 'planDuplicate', arg: (active ?? past[0] ?? drafts[0]).id })}</div>
    ${active ? activeCard(active) : '<div class="plan-card"><p class="muted">No tiene un plan activo. Activa un borrador cuando esté listo.</p></div>'}
    ${drafts.length ? `<div class="plan-card"><h3>Borradores</h3>${drafts.map(draftRow).join('')}</div>` : ''}
    ${past.length ? `<div class="plan-card"><h3>Anteriores</h3>${past.map(pastRow).join('')}</div>` : ''}
    </div>${reviewer()}`;
};

const refresh = () => showFile($('#file'), 'plans');
const showEditor = () => editDays(state.section, state.draft[state.section], (days) => planEditor(state.draft, state.section, days));
const showViewer = () => open($('#editor'), planViewer(state.viewing, state.section, range(state.viewing)));
const openEditor = (p) => {
  state.draft = structuredClone(p);
  state.section = 'routine';
  showEditor();
};

const fail = (id, text) => void ($(id).textContent = text);

const planActions = {
  planNew: () => { state.copying = null; open($('#sheet'), planForm(null)); },
  planDuplicate: (el) => { state.copying = find(el.dataset.arg); $('#editor').close(); open($('#sheet'), planForm(state.copying)); },
  planCreate: () => {
    const [title, start, end] = ['#newTitle', '#newStart', '#newEnd'].map((id) => $(id).value.trim());
    if (!title) return fail('#newError', 'Ponle un nombre al plan.');
    if (!start || !end) return fail('#newError', 'Elige la fecha de inicio y la de fin.');
    if (end < start) return fail('#newError', 'La fecha de fin debe ser igual o posterior a la de inicio.');
    const source = state.copying ?? { routine: { days: {} }, diet: { days: {}, notes: '' } };
    const created = structuredClone({ id: `p${Date.now()}`, title, start, end, status: 'draft', routine: source.routine, diet: source.diet });
    plans().push(created);
    $('#sheet').close();
    refresh();
    openEditor(created);
    toast('Borrador creado.');
  },
  planEdit: (el) => openEditor(find(el.dataset.arg)),
  planSection: (el) => { state.section = el.dataset.arg; showEditor(); },
  planSave: () => {
    const { draft } = state;
    if (!draft.title.trim()) return fail('#planError', 'Ponle un nombre al plan.');
    if (!draft.start || !draft.end || draft.end < draft.start) return fail('#planError', 'La fecha de fin debe ser igual o posterior a la de inicio.');
    Object.assign(find(draft.id), draft);
    $('#editor').close();
    refresh();
    toast('Plan guardado.');
  },
  planView: (el) => { state.viewing = find(el.dataset.arg); state.section = 'routine'; showViewer(); },
  planViewSection: (el) => { state.section = el.dataset.arg; showViewer(); },
  planAskActivate: (el) => {
    const current = plans().find((p) => p.status === 'active');
    open($('#confirm'), confirmPlan(`¿Activar ${find(el.dataset.arg).title}?`, current ? `${current.title} pasa a Anteriores y ya no se puede editar.` : 'El paciente lo verá en su libreta.', 'Activar', 'planActivate', el.dataset.arg, 'primary'));
  },
  planActivate: (el) => {
    plans().forEach((p) => { if (p.status === 'active') p.status = 'archived'; });
    find(el.dataset.arg).status = 'active';
    $('#confirm').close();
    refresh();
    toast('Plan activado.');
  },
  planAskDelete: (el) => open($('#confirm'), confirmPlan(`¿Borrar ${find(el.dataset.arg).title}?`, 'Es un borrador: el paciente nunca lo vio.', 'Borrar', 'planDelete', el.dataset.arg, 'danger')),
  planDelete: (el) => {
    plans().splice(plans().indexOf(find(el.dataset.arg)), 1);
    $('#confirm').close();
    refresh();
    toast('Borrador eliminado.');
  },
  planPdf: () => toast('Aquí se descarga el PDF del plan.'),
  planShare: () => open($('#confirm'), confirmPlan('Compartir', 'En el celular se abre el menú Compartir con el PDF adjunto. En la computadora se descarga el PDF y se abre el chat de WhatsApp del paciente para que lo adjuntes.', 'Entendido', 'close', '', 'primary')),
  planDemo: (el) => {
    state.expired = el.dataset.arg === 'expired';
    state.plans = el.dataset.arg === 'empty' ? [] : samplePlans();
    refresh();
  },
};

document.addEventListener('input', (event) => {
  const key = event.target.closest('[data-input]')?.dataset.input;
  if (['planTitle', 'planStart', 'planEnd'].includes(key)) state.draft[key.slice(4).toLowerCase()] = event.target.value;
});

export { plansTab, planActions };
