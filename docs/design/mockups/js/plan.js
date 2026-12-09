import { icon, btn } from './ui.js';

const meals = [['Desayuno', ['2 huevos revueltos', '2 tortillas de maíz', '1 taza de papaya']], ['Comida', ['120 g de pechuga de pollo', '1 taza de arroz', 'Ensalada verde con aceite de oliva']], ['Cena', ['1 yogur griego natural', '1 manzana', '15 g de almendras']]];
const week = [['Lunes · Empuje', ['Press de banca · 3 × 10', 'Press militar · 3 × 12']], ['Martes · Pierna', ['Sentadilla con barra · 3 × 10', 'Peso muerto rumano · 3 × 12']], ['Sábado · Tirón', ['Remo con barra · 3 × 10', 'Jalón al pecho · 3 × 10']]];

const groups = (list) => list.map(([title, items], i) => `<details class="ex" ${i ? '' : 'open'}><summary><span class="spacer strong">${title}</span>${icon('caret-down')}</summary>${items.map((item) => `<p class="line">${item}</p>`).join('')}</details>`).join('');

// Read only: the patient never edits the plan.
const planView = (tab) => `
  <div><h2 class="mine-title">Mi plan</h2><p class="muted">Definición · Fase 2, hasta el 12 de diciembre</p></div>
  <div class="seg" style="align-self:flex-start">${[['diet', 'Dieta'], ['routine', 'Rutina']].map(([id, label]) => `<button type="button" aria-pressed="${id === tab}" data-act="planTab" data-arg="${id}">${label}</button>`).join('')}</div>
  ${groups(tab === 'diet' ? meals : week)}
  ${btn('Descargar PDF', { ico: 'file-pdf' })}`;

export { planView };
