const $ = (sel, root = document) => root.querySelector(sel);
const icon = (name) => `<i class="ph-bold ph-${name}" aria-hidden="true"></i>`;
const btn = (label, { ico, kind = '', act = 'demo', arg = '' } = {}) =>
  `<button type="button" class="btn ${kind}" data-act="${act}" data-arg="${arg}">${ico ? icon(ico) : ''}${label}</button>`;
const closeBtn = `<button type="button" class="btn ghost icon" data-act="close" aria-label="Cerrar">${icon('x')}</button>`;
const field = (label, attrs = '') => `<label class="field">${label}<input class="input" ${attrs}></label>`;

let toastTimer;
const toast = (text) => {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = text;
  (document.querySelector('dialog[open]:last-of-type') ?? document.body).append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 2600);
};

const open = (dialog, html) => {
  dialog.innerHTML = html;
  if (!dialog.open) dialog.showModal();
};

const dockItem = ([id, label, ico], current) =>
  `<button type="button" class="nav" data-act="go" data-arg="${id}" aria-label="${label}" ${id === current ? 'aria-current="page"' : ''}>${icon(ico)}<span>${label}</span></button>`;

// Preview another client colour with ?color=azul or ?color=carmin
const colors = { azul: 'oklch(53% 0.22 262)', carmin: 'oklch(55% 0.22 20)' };
const picked = colors[new URLSearchParams(location.search).get('color')];
if (picked) {
  const root = document.documentElement.style;
  root.setProperty('--brand', picked);
  root.setProperty('--on-brand', 'oklch(98.5% 0.003 260)');
  root.setProperty('--brand-hover-base', 'black');
}

export { $, icon, btn, closeBtn, field, toast, open, dockItem };
