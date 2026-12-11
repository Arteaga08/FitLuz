import { $, icon, btn, closeBtn, toast } from './ui.js';
import { lookPicker, lookActions, saveLook, restoreLook } from './themes.js';

let twoFactor = true;
let hasLogo = false;

const account = () => `
  <div class="d-head"><div class="spacer"><h2>Tu consultorio</h2><p class="muted small">nutriologa@ejemplo.com</p></div>${closeBtn}</div>
  <div class="d-body">
    <div class="line">${twoFactor
      ? `<span class="chip ok">${icon('shield-check')}Verificación en dos pasos: activada</span>`
      : `<span class="chip warn">${icon('shield-warning')}Verificación en dos pasos: sin activar</span>`}</div>
    <button type="button" class="line" data-act="settings">${icon('gear')}<span class="spacer strong">Ajustes</span>${icon('caret-right')}</button>
    <div class="line"><p class="muted small">Para cambiar tu contraseña, escríbele a soporte.</p></div>
    <div class="line">${btn('Salir', { ico: 'sign-out' })}</div>
    <label class="mock-only"><input type="checkbox" data-act="mockTwoFactor" ${twoFactor ? '' : 'checked'}>Solo maqueta: sin verificación en dos pasos</label>
  </div>`;

const logo = () => (hasLogo
  ? `<div class="logo-prev"><img src="../logo-placeholder.svg" alt="Tu logo">${btn('Cambiar', { act: 'logoBad' })}${btn('Quitar', { kind: 'ghost', act: 'logoRemove' })}</div>`
  : btn('Subir logo', { ico: 'upload-simple', act: 'logoAdd' }));

const row = (act, title, text) => `<button type="button" class="line" data-act="${act}"><span class="spacer"><span class="strong">${title}</span><br><span class="muted small">${text}</span></span>${icon('caret-right')}</button>`;

const settings = () => `
  <div class="d-head"><h2 class="spacer">Ajustes</h2>${closeBtn}</div>
  <div class="d-body">
    <div class="grid2">
      <label class="field">Tu nombre<input class="input" value="Laura"></label>
      <label class="field">Nombre del consultorio<input class="input" value="Tu consultorio"></label>
      <label class="field">Cuota por consulta<input class="input" id="fee" inputmode="decimal" value="700"><span class="error small hint" id="feeError" role="alert" hidden>Escribe la cuota en pesos.</span></label>
      <div class="field">Logo<div id="logo">${logo()}</div><span class="error small hint" id="logoError" role="alert" hidden>El logo tiene que ser JPG, PNG o WebP de máximo 2 MB.</span><span class="muted small hint">Sale en los PDF de tus pacientes.</span></div>
    </div>
    ${lookPicker()}
    <div class="field" style="margin:16px 0">Mensaje de WhatsApp
      <p class="fixed-name">Hola <span class="chip">${icon('lock')}Nombre del paciente</span>,</p>
      <textarea class="input" rows="2" aria-label="Resto del mensaje">te recuerdo tu cita del {fecha} a las {hora}.</textarea>
      <span class="muted small hint">El nombre se pone solo. Usa {fecha} y {hora} donde quieras que salgan. Si lo dejas vacío, se manda el mensaje de siempre.</span>
    </div>
    ${row('labels', 'Etiquetas de la agenda', 'Para citas y pendientes')}
    ${row('telegram', 'Recordatorios por Telegram', 'Avisos para ti')}
    ${row('notice', 'Aviso de privacidad', 'El que aceptan tus pacientes')}
  </div>
  <div class="d-foot">${btn('Cancelar', { act: 'close' })}${btn('Guardar cambios', { kind: 'primary', act: 'saveSettings' })}</div>`;

const paintLogo = () => { $('#logo').innerHTML = logo(); };

const accountActions = {
  ...lookActions,
  mockTwoFactor: () => { twoFactor = !twoFactor; $('#account').innerHTML = account(); },
  logoAdd: () => { hasLogo = true; $('#logoError').hidden = true; paintLogo(); },
  // The second pick shows what a rejected file looks like.
  logoBad: () => { $('#logoError').hidden = false; },
  logoRemove: () => { hasLogo = false; $('#logoError').hidden = true; paintLogo(); },
  saveSettings: () => {
    const valid = /^\d+(\.\d{1,2})?$/.test($('#fee').value.trim());
    $('#feeError').hidden = valid;
    if (!valid) return $('#fee').focus();
    saveLook();
    $('#sheet').close();
    toast('Cambios guardados.');
  },
};

// Theme and color preview while Ajustes is open; closing without saving puts the saved ones back.
$('#sheet').addEventListener('close', restoreLook);

export { account, settings, accountActions };
