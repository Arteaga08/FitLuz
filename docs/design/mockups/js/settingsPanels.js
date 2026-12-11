import { $, icon, btn, closeBtn, toast, open } from './ui.js';
import { LABELS } from './agendaData.js';

const head = (title, text) => `<div class="d-head"><div class="spacer"><h2>${title}</h2>${text ? `<p class="muted small">${text}</p>` : ''}</div>${closeBtn}</div>`;
const sub = () => $('#sub');
const show = (html) => open(sub(), html);

// ---------- Agenda labels ----------
const COLORS = [['Azul', '#2563EB'], ['Verde', '#16A34A'], ['Morado', '#9333EA'], ['Naranja', '#EA580C'], ['Gris', '#6B7280'], ['Rosa', '#DB2777'], ['Turquesa', '#0891B2'], ['Amarillo', '#CA8A04'], ['Rojo', '#DC2626']];
const labels = Object.entries(LABELS).map(([name, color]) => ({ name, color, active: true }));
let editing = null; // index, 'new' or null

const labelForm = (label) => `
  <form class="stack" style="gap:10px;width:100%" onsubmit="return false">
    <label class="field">Nombre<input class="input" id="labelName" maxlength="40" value="${label?.name ?? ''}"></label>
    <span class="error small" id="labelError" role="alert" hidden></span>
    <fieldset class="colors" style="margin:0"><legend>Color</legend>
      ${COLORS.map(([name, color]) => `<button type="button" class="swatch" style="--c:${color};--ink-on:white" data-act="labelColor" data-arg="${color}" aria-pressed="${color === (label?.color ?? '#6B7280')}">${icon('check')}<span>${name}</span></button>`).join('')}
    </fieldset>
    <div class="row wrap" style="gap:8px">
      ${label ? btn(label.active ? 'Archivar' : 'Reactivar', { kind: 'ghost', ico: label.active ? 'archive' : 'arrow-counter-clockwise', act: 'labelToggle' }) : ''}
      <span class="spacer"></span>
      ${btn('Cancelar', { act: 'labelCancel' })}${btn('Guardar', { kind: 'primary', act: 'labelSave' })}
    </div>
    ${label?.active ? '<p class="muted small">Archivada deja de ofrecerse, pero las citas que ya la tienen la conservan.</p>' : ''}
  </form>`;

const labelLine = (label, i) => (editing === i
  ? `<div class="line">${labelForm(label)}</div>`
  : `<button type="button" class="line" data-act="labelEdit" data-arg="${i}"><span class="dot" style="--tag:${label.color}"></span><span class="spacer ${label.active ? '' : 'muted'}">${label.name}</span>${label.active ? '' : `<span class="chip">${icon('archive')}Archivada</span>`}${icon('pencil-simple')}</button>`);

const labelsPanel = () => `
  ${head('Etiquetas de la agenda', 'Para citas y pendientes')}
  <div class="d-body">
    ${labels.map(labelLine).join('')}
    <div class="line">${editing === 'new' ? labelForm() : btn('Nueva etiqueta', { ico: 'plus', act: 'labelNew' })}</div>
  </div>`;

const paintLabels = () => show(labelsPanel());

// ---------- Telegram ----------
let tgState = 'unlinked';
let tgLinking = false;
const hours = Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === 7 ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('');
const leads = [5, 10, 15, 30, 45, 60, 90, 120].map((m) => `<option value="${m}" ${m === 30 ? 'selected' : ''}>${m} minutos antes</option>`).join('');

const tgLink = () => {
  if (tgState === 'off') return `<div class="line"><span class="chip">${icon('prohibit')}Sin activar</span><p class="muted small">Los recordatorios por Telegram todavía no están activados. Escríbele a soporte.</p></div>`;
  if (tgState === 'linked') return `<div class="line"><span class="chip ok">${icon('check')}Vinculado desde el 3 de diciembre</span><span class="spacer"></span>${btn('Desvincular', { kind: 'danger', act: 'tgAskUnlink' })}</div>`;
  if (tgLinking) return `<div class="line"><p class="spacer">Abre Telegram y toca <b>Iniciar</b>. El enlace dura 10 minutos.</p><div class="row wrap" style="gap:8px;width:100%">${btn('Abrir Telegram', { kind: 'primary', ico: 'telegram-logo' })}${btn('Ya lo hice', { act: 'tgDone' })}</div></div>`;
  return `<div class="line"><p class="spacer">Recibe tus avisos en Telegram: el resumen del día y cada cita.</p>${btn('Vincular mi Telegram', { kind: 'primary', ico: 'telegram-logo', act: 'tgStart' })}</div>`;
};

const telegramPanel = () => `
  ${head('Recordatorios por Telegram', 'Avisos para ti')}
  <div class="d-body">
    ${tgLink()}
    ${tgState === 'off' ? '' : `<div class="grid2" style="margin-top:12px">
      <label class="field">Resumen del día<select class="input">${hours}</select></label>
      <label class="field">Aviso de cada cita<select class="input">${leads}</select></label>
    </div>`}
    <div class="mock-only">Solo maqueta:<div class="seg">${[['off', 'Sin activar'], ['unlinked', 'Sin vincular'], ['linked', 'Vinculado']].map(([id, l]) => `<button type="button" aria-pressed="${id === tgState}" data-act="tgMock" data-arg="${id}">${l}</button>`).join('')}</div></div>
  </div>
  ${tgState === 'off' ? '' : `<div class="d-foot">${btn('Cancelar', { act: 'close' })}${btn('Guardar horarios', { kind: 'primary', act: 'tgSave' })}</div>`}`;

const paintTelegram = () => show(telegramPanel());

// ---------- Privacy notice ----------
const NOTICE = 'AVISO DE PRIVACIDAD\n\nTu consultorio es responsable de los datos personales y de salud que nos compartes. Los usamos para llevar tu seguimiento, armar tus planes y agendar tus citas.\n\nNo los vendemos ni los compartimos sin tu permiso. Puedes pedir verlos, corregirlos, borrarlos u oponerte a su uso escribiendo a nutriologa@ejemplo.com.';
let version = 2;
let noticeMode = 'view'; // view | write

const noticeBody = () => {
  if (noticeMode === 'write') return `
    <label class="field">Texto del aviso<textarea class="input long" id="noticeText">${version ? NOTICE : ''}</textarea></label>
    <span class="error small" id="noticeError" role="alert" hidden>El aviso es muy corto: escribe al menos 50 caracteres.</span>`;
  if (!version) return `<p class="muted">Todavía no publicas tu aviso. Sin él no puedes mandar el enlace de consentimiento.</p>`;
  return `<p class="strong">Versión ${version}</p><p class="muted small" style="margin-bottom:10px">Publicada el ${version === 2 ? '1' : '8'} de diciembre</p><div class="notice-text" tabindex="0">${NOTICE}</div>`;
};

const noticePanel = () => `
  ${head('Aviso de privacidad', 'El que aceptan tus pacientes')}
  <div class="d-body">
    ${noticeBody()}
    <label class="mock-only"><input type="checkbox" data-act="noticeEmpty" ${version ? '' : 'checked'}>Solo maqueta: sin aviso publicado</label>
  </div>
  <div class="d-foot">${noticeMode === 'write'
    ? btn('Cancelar', { act: 'noticeCancel' }) + btn('Publicar', { kind: 'primary', act: 'noticeAsk' })
    : btn(version ? 'Publicar versión nueva' : 'Publicar aviso', { kind: 'primary', act: 'noticeWrite' })}</div>`;

const paintNotice = () => show(noticePanel());

const question = (title, text, action, act, kind = 'primary') => open($('#confirm'), `
  ${head(title)}
  <div class="d-body"><p>${text}</p></div>
  <div class="d-foot">${btn('Cancelar', { act: 'close' })}${btn(action, { kind, act })}</div>`);

const panelActions = {
  labels: () => { editing = null; paintLabels(); },
  labelNew: () => { editing = 'new'; paintLabels(); },
  labelEdit: (el) => { editing = Number(el.dataset.arg); paintLabels(); },
  labelCancel: () => { editing = null; paintLabels(); },
  labelColor: (el) => el.parentElement.querySelectorAll('.swatch').forEach((s) => s.setAttribute('aria-pressed', s === el)),
  labelToggle: () => { labels[editing].active = !labels[editing].active; editing = null; paintLabels(); toast('Etiqueta actualizada.'); },
  labelSave: () => {
    const name = $('#labelName').value.trim();
    const taken = labels.some((l, i) => i !== editing && l.name.toLowerCase() === name.toLowerCase());
    if (!name || taken) {
      $('#labelError').textContent = taken ? 'Ya tienes una etiqueta con ese nombre.' : 'Escribe el nombre de la etiqueta.';
      $('#labelError').hidden = false;
      return;
    }
    const color = sub().querySelector('.swatch[aria-pressed=true]').dataset.arg;
    if (editing === 'new') labels.push({ name, color, active: true });
    else Object.assign(labels[editing], { name, color });
    editing = null;
    paintLabels();
    toast('Etiqueta guardada.');
  },
  telegram: () => { tgLinking = false; paintTelegram(); },
  tgMock: (el) => { tgState = el.dataset.arg; tgLinking = false; paintTelegram(); },
  tgStart: () => { tgLinking = true; paintTelegram(); },
  tgDone: () => { tgState = 'linked'; tgLinking = false; paintTelegram(); },
  tgAskUnlink: () => question('¿Desvincular Telegram?', 'Dejarás de recibir tus avisos hasta que lo vuelvas a vincular.', 'Desvincular', 'tgUnlink', 'danger'),
  tgUnlink: () => { $('#confirm').close(); tgState = 'unlinked'; paintTelegram(); toast('Telegram desvinculado.'); },
  tgSave: () => { sub().close(); toast('Horarios guardados.'); },
  notice: () => { noticeMode = 'view'; paintNotice(); },
  noticeEmpty: () => { version = version ? 0 : 2; noticeMode = 'view'; paintNotice(); },
  noticeWrite: () => { noticeMode = 'write'; paintNotice(); },
  noticeCancel: () => { noticeMode = 'view'; paintNotice(); },
  noticeAsk: () => {
    const short = $('#noticeText').value.trim().length < 50;
    $('#noticeError').hidden = !short;
    if (!short) question(`¿Publicar la versión ${version + 1}?`, 'Todos tus pacientes tendrán que volver a aceptarlo. Una versión publicada ya no se puede editar.', 'Publicar', 'noticePublish');
  },
  noticePublish: () => { $('#confirm').close(); version += 1; noticeMode = 'view'; paintNotice(); toast('Aviso publicado.'); },
};

export { panelActions };
