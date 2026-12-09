import { icon } from './ui.js';

const rows = [
  ['Ana López', '55 1234 5678', 'Bajar grasa', 'Consentimiento aceptado'],
  ['Carlos Ruiz', '55 8765 4321', 'Ganar músculo', 'Falta consentimiento'],
  ['Jorge Díaz', '33 2468 1357', 'Rendimiento', 'Consentimiento aceptado'],
  ['Marta Gil', '81 9753 8642', 'Recomposición', 'Consentimiento aceptado'],
];

const patients = () => `
<div class="stack">
  <div class="row wrap">
    <label class="field spacer" style="min-width:240px"><input class="input" placeholder="Buscar por nombre o teléfono" aria-label="Buscar paciente"></label>
    <div class="seg"><button type="button" aria-pressed="true" data-act="demo">Activos</button><button type="button" aria-pressed="false" data-act="demo">Inactivos</button></div>
  </div>
  <section class="panel">
    ${rows.map(([name, phone, goal, consent]) => `
      <button type="button" class="line" data-act="file" data-arg="follow">
        <span class="spacer"><span class="strong">${name}</span><br><span class="muted small">${phone} · ${goal}</span></span>
        <span class="chip ${consent.startsWith('Falta') ? 'warn' : ''}">${consent}</span>${icon('caret-right')}
      </button>`).join('')}
  </section>
</div>`;

export { patients };
