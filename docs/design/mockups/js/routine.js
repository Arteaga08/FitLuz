import { icon, btn, closeBtn, field } from './ui.js';
import { SET_TYPES, DAYS, workouts } from './sessions.js';

const setLine = ([type, reps, kg], i) => `
  <select class="input" aria-label="Tipo de la serie ${i + 1}">${Object.entries(SET_TYPES).map(([id, label]) => `<option ${id === type ? 'selected' : ''}>${label}</option>`).join('')}</select>
  <input class="input" value="${reps}" inputmode="numeric" aria-label="Repeticiones, serie ${i + 1}">
  <input class="input" value="${kg}" inputmode="decimal" aria-label="Peso en kg, serie ${i + 1}">
  <button type="button" class="btn ghost icon" data-act="demo" aria-label="Quitar serie ${i + 1}">${icon('x')}</button>`;

const exerciseBlock = ({ name, rest, sets }) => `
  <div class="block">
    <div class="row"><p class="strong spacer">${name}</p><button type="button" class="btn ghost icon" data-act="demo" aria-label="Quitar ${name}">${icon('trash')}</button></div>
    <label class="field rest">Descanso entre series (segundos)<input class="input" value="${rest}" inputmode="numeric"></label>
    <div class="set-lines"><span class="muted small">Tipo</span><span class="muted small">Reps</span><span class="muted small">kg</span><span></span>${sets.map(setLine).join('')}</div>
    <div class="wide-btn">${btn('Agregar serie', { ico: 'plus' })}</div>
  </div>`;

// Without an id it is a new routine.
const routineForm = (id) => {
  const workout = workouts.find((w) => w.id === id) ?? { name: '', days: [], exercises: [] };
  return `
  <div class="d-head"><h2 class="spacer">${id ? 'Editar rutina' : 'Nueva rutina'}</h2>${closeBtn}</div>
  <div class="d-body">
    ${field('Nombre', `value="${workout.name}" placeholder="Ej. Pierna"`)}
    <fieldset class="days"><legend>Días de la semana</legend>${DAYS.map((d, i) => `<button type="button" class="day" data-act="toggleDay" aria-label="${d}" aria-pressed="${workout.days.includes(i)}">${d.slice(0, 3)}</button>`).join('')}</fieldset>
    ${workout.exercises.map(exerciseBlock).join('')}
    <div class="wide-btn outlined">${btn('Agregar ejercicio', { ico: 'plus' })}</div>
  </div>
  <div class="d-foot">${btn('Cancelar', { act: 'close' })}${btn('Guardar rutina', { kind: 'primary', act: 'saved', arg: 'Rutina guardada.' })}</div>`;
};

export { routineForm };
