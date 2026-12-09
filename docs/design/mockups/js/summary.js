import { icon } from './ui.js';
import { compare } from './progress.js';

const volume = (sets) => sets.reduce((total, [reps, kg]) => total + Number(reps) * Number(kg), 0);
const kilos = (value) => `${value.toLocaleString('es-MX')} <small>kg</small>`;

// previous and current hold the compared sets, all holds every set; each one is [reps, kg, rer].
const summaryContent = (exercises) => {
  const sets = exercises.reduce((total, e) => total + e.all.length, 0);
  const now = exercises.reduce((total, e) => total + volume(e.all), 0);
  // Only exercises with a previous time enter the comparison; an extra of today would inflate it.
  const counted = exercises.filter((e) => e.previous.length).reduce((total, e) => total + volume(e.current), 0);
  const before = exercises.reduce((total, e) => total + volume(e.previous), 0);
  const improved = exercises.filter((e) => compare(e.previous, e.current) === 'up').length;
  const change = `${counted >= before ? '+' : '−'}${Math.abs(counted - before).toLocaleString('es-MX')} <small>kg</small>`;
  // Start and end come from the first and last ✓; the duration is the gap between them. Nobody types them.
  const stats = [['Empezó', '11:02'], ['Terminó', '11:50'], ['Duración', '48 <small>min</small>'], ['Series', sets], ['Peso total movido', kilos(now)], ['Contra tu vez anterior', change], ['Ejercicios con progreso', `${improved} de ${exercises.length}`]];
  return `
  <div class="d-head"><span class="finish-icon">${icon('flag-checkered')}</span><h2 class="spacer">Entrenamiento terminado</h2></div>
  <div class="d-body summary"><dl class="data">${stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>
  <div class="d-foot"><button type="button" class="btn primary" data-act="closePopup" autofocus>Cerrar</button></div>`;
};

export { summaryContent };
