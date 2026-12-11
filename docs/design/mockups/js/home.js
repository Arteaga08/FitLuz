import { icon, btn } from './ui.js';

const appointment = (time, name, label, color, state, actions) => `
  <div class="line">
    <span class="time-col">${time}</span>
    <div class="spacer"><div class="strong">${name}</div>
      <div class="muted small row" style="gap:6px"><span class="dot" style="--tag:${color}"></span>${label}</div></div>
    ${state}
    <div class="row wrap" style="gap:6px;width:100%;padding-left:66px">${actions}</div>
  </div>`;

const home = () => `
<div class="cols">
  <div class="stack">
    <section class="panel">
      <header><h2>Citas de hoy</h2><span class="muted small">3 citas</span></header>
      ${appointment('09:00', 'Ana López', 'Seguimiento', 'oklch(75% .13 220)', '<span class="chip ok">' + icon('check') + 'Atendida</span>', btn('Ver expediente', { kind: 'ghost', act: 'file', arg: 'follow' }))}
      ${appointment('11:30', 'Carlos Ruiz', 'Primera consulta', 'oklch(74% .155 298)', '<span class="chip">Confirmada</span>', btn('Atendida', { ico: 'check', act: 'attended', arg: 'a3' }) + btn('WhatsApp', { ico: 'whatsapp-logo', kind: 'ghost' }) + btn('Ver expediente', { kind: 'ghost', act: 'file', arg: 'follow' }))}
      ${appointment('17:00', 'Marta Gil', 'Actualizar dieta', 'oklch(80% .13 70)', '<span class="chip warn">' + icon('clock') + 'Por confirmar</span>', btn('Confirmar', { kind: 'primary' }) + btn('WhatsApp', { ico: 'whatsapp-logo', kind: 'ghost' }) + btn('Ver expediente', { kind: 'ghost', act: 'file', arg: 'follow' }))}
    </section>
  </div>
  <div class="stack">
    <section class="panel">
      <header><h2>Pendientes de hoy</h2></header>
      <label class="line" style="min-height:56px;cursor:pointer"><input type="checkbox" style="width:22px;height:22px;accent-color:var(--brand)"><span class="spacer">Preparar plan de Carlos</span><span class="muted small">12:30</span></label>
      <label class="line" style="min-height:56px;cursor:pointer"><input type="checkbox" style="width:22px;height:22px;accent-color:var(--brand)"><span class="spacer">Mandar dieta a Luis</span><span class="muted small">Todo el día</span></label>
    </section>
    <section class="panel">
      <header><h2>Planes por renovar</h2></header>
      <button type="button" class="line" data-act="file" data-arg="plans"><span class="spacer"><span class="strong">Ana López</span><br><span class="muted small">Termina el 12 de diciembre</span></span><span class="chip warn">${icon('clock')}En 4 días</span></button>
      <button type="button" class="line" data-act="file" data-arg="plans"><span class="spacer"><span class="strong">Jorge Díaz</span><br><span class="muted small">Terminó el 5 de diciembre</span></span><span class="chip bad">${icon('warning')}Vencido</span></button>
    </section>
    <section class="panel">
      <header><h2>Sin pagar</h2></header>
      <button type="button" class="line" data-act="file" data-arg="visits"><span class="spacer"><span class="strong">Marta Gil</span><br><span class="muted small">Consulta del 1 de diciembre</span></span><span class="strong">$700</span></button>
    </section>
  </div>
</div>`;

export { home };
