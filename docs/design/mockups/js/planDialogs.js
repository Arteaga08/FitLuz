import { btn, closeBtn, field, icon } from './ui.js';
import { SET_TYPES, DAYS } from './sessions.js';

const sections = (current, act) => `<div class="seg plan-seg">${[['routine', 'Rutina'], ['diet', 'Dieta']].map(([id, label]) => `<button type="button" aria-pressed="${id === current}" data-act="${act}" data-arg="${id}">${label}</button>`).join('')}</div>`;

// A new plan, or a copy of another one: both only ask for the name and the dates.
const planForm = (source) => `
  <div class="d-head"><h2 class="spacer">${source ? 'Duplicar plan' : 'Nuevo plan'}</h2>${closeBtn}</div>
  <div class="d-body">
    ${source ? `<p class="muted small">Se copian la rutina y la dieta de ${source.title}.</p>` : ''}
    ${field('Nombre', `id="newTitle" value="${source?.title ?? ''}" maxlength="80" placeholder="Ej. Definición · Fase 1"`)}
    <div class="grid2">${field('Inicio', 'id="newStart" type="date" value="2026-12-14"')}${field('Fin', 'id="newEnd" type="date" value="2027-01-10"')}</div>
    <p class="error small" id="newError" role="alert"></p>
  </div>
  <div class="d-foot">${btn('Cancelar', { act: 'close' })}${btn('Crear borrador', { kind: 'primary', act: 'planCreate' })}</div>`;

const planEditor = (plan, section, days) => `
  <div class="d-head"><div class="spacer"><h2>Editar plan</h2><p class="muted small">${plan.status === 'active' ? 'Es el plan activo: el paciente ve los cambios en cuanto guardes.' : 'Borrador: el paciente todavía no lo ve.'}</p></div>${closeBtn}</div>
  <div class="d-body stack">
    ${field('Nombre', `data-input="planTitle" value="${plan.title}" maxlength="80"`)}
    <div class="grid2">${field('Inicio', `data-input="planStart" type="date" value="${plan.start}"`)}${field('Fin', `data-input="planEnd" type="date" value="${plan.end}"`)}</div>
    ${sections(section, 'planSection')}
    ${days}
  </div>
  <div class="d-foot"><p class="error small spacer" id="planError" role="alert"></p>${btn('Cancelar', { act: 'close' })}${btn('Guardar plan', { kind: 'primary', act: 'planSave' })}</div>`;

const setText = (set, i) => `<p class="line"><span class="spacer">Serie ${i + 1} · ${SET_TYPES[set.type]}</span><span class="strong">${[set.reps && `${set.reps} reps`, set.load].filter(Boolean).join(' · ')}</span></p>`;
const moveText = (move) => `
  <div class="block"><p class="strong">${move.name}</p>${move.series.map(setText).join('')}
    ${move.rest ? `<p class="muted small">Descanso: ${move.rest} segundos</p>` : ''}${move.notes ? `<p class="muted small">${move.notes}</p>` : ''}</div>`;
const mealText = (meal) => `
  <div class="block"><p class="strong">${meal.name}</p>${meal.items.map((item) => `<p class="line"><span class="spacer">${item.food}</span><span class="muted">${item.portion}</span></p>`).join('')}
    ${meal.notes ? `<p class="muted small">${meal.notes}</p>` : ''}</div>`;

const dayGroup = ([index, content], position) => `
  <details class="ex" ${position ? '' : 'open'}><summary><span class="spacer strong">${DAYS[index]}${content.title ? ` · ${content.title}` : ''}</span>${icon('caret-down')}</summary>
    ${content.moves ? content.moves.map(moveText).join('') : content.meals.map(mealText).join('')}</details>`;

// Previous plans are read only.
const planViewer = (plan, section, range) => `
  <div class="d-head"><div class="spacer"><h2>${plan.title}</h2><p class="muted small">${range}</p></div>${closeBtn}</div>
  <div class="d-body stack">
    ${sections(section, 'planViewSection')}
    ${Object.entries(plan[section].days).map(dayGroup).join('') || `<p class="muted small day-empty">Este plan no tiene ${section === 'routine' ? 'rutina' : 'dieta'}.</p>`}
    ${section === 'diet' && plan.diet.notes ? `<p class="muted">${plan.diet.notes}</p>` : ''}
  </div>
  <div class="d-foot">${btn('Duplicar', { ico: 'copy', act: 'planDuplicate', arg: plan.id })}${btn('PDF', { ico: 'file-pdf', act: 'planPdf' })}</div>`;

const confirmPlan = (title, text, label, act, arg, kind) => `
  <div class="d-head"><h2 class="spacer">${title}</h2></div>
  <div class="d-body"><p class="muted">${text}</p></div>
  <div class="d-foot">${act === 'close' ? '' : btn('Cancelar', { act: 'close' })}${btn(label, { kind, act, arg })}</div>`;

export { planForm, planEditor, planViewer, confirmPlan };
