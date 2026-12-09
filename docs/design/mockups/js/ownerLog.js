import { icon, btn } from './ui.js';
import { DAYS, workouts } from './sessions.js';

const dayNames = (days) => days.map((d) => DAYS[d]).join(' y ');

const workoutList = (tabs) => `
  <div class="log-head"><h2>Mis entrenamientos</h2>${tabs}</div>
  ${workouts.map((w) => `
    <section class="ex">
      <div class="row wrap"><h3 class="workout-name spacer">${w.name}</h3>${w.days.includes(1) ? `<span class="chip ok">${icon('calendar-blank')}Toca hoy</span>` : ''}</div>
      <p class="muted small">${dayNames(w.days)}</p>
      <p>${w.exercises.map((e) => e.name).join(' · ')}</p>
      <div class="row" style="gap:8px;margin-top:12px">${btn('Comenzar', { kind: 'primary', ico: 'play', act: 'start', arg: w.id })}${btn('Editar', { ico: 'pencil-simple', act: 'routine', arg: w.id })}</div>
    </section>`).join('')}
  ${btn('Agregar rutina', { ico: 'plus', act: 'routine' })}`;

export { workoutList };
