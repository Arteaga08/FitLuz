import { icon, btn, closeBtn, field } from './ui.js';

const account = () => `
  <div class="d-head"><div class="spacer"><h2>Tu consultorio</h2><p class="muted small">nutriologa@ejemplo.com</p></div>${closeBtn}</div>
  <div class="d-body">
    <div class="line"><span class="chip ok">${icon('shield-check')}Verificación en dos pasos: activada</span></div>
    <button type="button" class="line" data-act="settings">${icon('gear')}<span class="spacer strong">Ajustes</span>${icon('caret-right')}</button>
    <div class="line"><p class="muted small">Para cambiar tu contraseña, escríbele a soporte.</p></div>
    <div class="line">${btn('Salir', { ico: 'sign-out' })}</div>
  </div>`;

// Every option is checked for contrast; only the accent changes.
const swatches = [['Violeta', 'oklch(74% .155 298)', 'oklch(16% .012 260)'], ['Azul', 'oklch(53% .22 262)', 'oklch(98.5% .003 260)'], ['Carmín', 'oklch(55% .22 20)', 'oklch(98.5% .003 260)'], ['Rosa', 'oklch(75% .17 350)', 'oklch(16% .012 260)'], ['Naranja', 'oklch(75% .16 55)', 'oklch(16% .012 260)'], ['Cian', 'oklch(80% .12 220)', 'oklch(16% .012 260)']];

const colorPicker = () => `
  <fieldset class="colors"><legend>Color de tu sistema</legend>
    ${swatches.map(([name, color, ink], i) => `<button type="button" class="swatch" style="--c:${color};--ink-on:${ink}" data-act="color" aria-pressed="${i === 0}">${icon('check')}<span>${name}</span></button>`).join('')}
  </fieldset>`;

const pickColor = (el) => {
  const root = document.documentElement.style;
  root.setProperty('--brand', el.style.getPropertyValue('--c'));
  root.setProperty('--on-brand', el.style.getPropertyValue('--ink-on'));
  el.parentElement.querySelectorAll('.swatch').forEach((s) => s.setAttribute('aria-pressed', s === el));
};

const settings = () => `
  <div class="d-head"><h2 class="spacer">Ajustes</h2>${closeBtn}</div>
  <div class="d-body">
    <div class="grid2">${field('Tu nombre', 'value="Laura"')}${field('Nombre del consultorio', 'value="Tu consultorio"')}${field('Cuota por consulta', 'value="700"')}<div class="field">Logo${btn('Subir logo', { ico: 'upload-simple' })}</div></div>
    ${colorPicker()}
    <div class="field" style="margin:14px 0">Mensaje de WhatsApp
      <p class="fixed-name">Hola <span class="chip">${icon('lock')}Nombre del paciente</span>,</p>
      <textarea class="input" rows="2" aria-label="Resto del mensaje">te recuerdo tu cita.</textarea>
      <span class="muted small">El nombre se pone solo y no se puede borrar.</span>
    </div>
    ${['Etiquetas', 'Recordatorios por Telegram', 'Aviso de privacidad'].map((t) => `<button type="button" class="line" data-act="demo"><span class="spacer">${t}</span>${icon('caret-right')}</button>`).join('')}
  </div>
  <div class="d-foot">${btn('Cancelar', { act: 'close' })}${btn('Guardar cambios', { kind: 'primary', act: 'saved', arg: 'Cambios guardados.' })}</div>`;

export { account, settings, pickColor };
