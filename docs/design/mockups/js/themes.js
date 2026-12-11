import { icon } from './ui.js';

// id, name, preview: page, ink, line, theme brand, display font, corner
const THEMES = [
  ['ultravioleta', 'Ultravioleta', 'oklch(15% .035 285)', 'oklch(96% .012 290)', 'oklch(37% .07 285)', 'oklch(74% .155 298)', "'Sora'", '14px'],
  ['carmin', 'Carmín', 'oklch(14% .008 20)', 'oklch(96% .006 40)', 'oklch(35% .018 20)', 'oklch(55% .22 20)', "'Barlow Condensed'", '4px'],
  ['tiza', 'Tiza', 'oklch(16.5% .004 250)', 'oklch(95% .006 85)', 'oklch(37% .008 250)', 'oklch(93% .012 85)', "'Space Grotesk'", '3px'],
  ['pulso', 'Pulso', 'oklch(17% .012 330)', 'oklch(96% .006 330)', 'oklch(35% .02 330)', 'oklch(57% .23 350)', "'Big Shoulders Display'", '999px'],
];

// Brand colors a client can pick on top of any theme (all pass 3:1 on the four themes). null = the theme's own.
const LIGHT = 'oklch(98.5% .003 260)';
const DARK = 'oklch(16% .012 260)';
const BRANDS = [['Violeta', '#B793FF', DARK], ['Azul', '#175EE8', LIGHT], ['Carmín', '#D40237', LIGHT], ['Rosa', '#FB7CBD', DARK], ['Naranja', '#F98F3A', DARK], ['Cian', '#52CFF3', DARK]];

const read = () => {
  try { return JSON.parse(localStorage.getItem('look')) ?? {}; } catch { return {}; }
};
const look = { theme: 'ultravioleta', brand: null, ...read() };

const applyLook = () => {
  const root = document.documentElement;
  root.dataset.theme = look.theme;
  const brand = BRANDS.find(([name]) => name === look.brand);
  for (const prop of ['--brand', '--on-brand', '--brand-hover-base']) root.style.removeProperty(prop);
  if (!brand) return;
  root.style.setProperty('--brand', brand[1]);
  root.style.setProperty('--on-brand', brand[2]);
  root.style.setProperty('--brand-hover-base', brand[2] === LIGHT ? 'black' : 'white');
};
const saveLook = () => localStorage.setItem('look', JSON.stringify(look));
const restoreLook = () => { Object.assign(look, { theme: 'ultravioleta', brand: null }, read()); applyLook(); };

const themeCards = () => THEMES.map(([id, name, paper, ink, line, brand, font, corner]) => `
  <button type="button" class="theme-card" data-act="theme" data-arg="${id}" aria-pressed="${id === look.theme}">
    <span class="demo" style="--p:${paper};--k:${ink};--l:${line};--b:${brand};--f:${font};--cr:${corner}" aria-hidden="true"><b>Aa</b><span></span></span>
    <span class="name">${id === look.theme ? icon('check') : ''}${name}</span>
  </button>`).join('');

const swatches = () => {
  const themeBrand = THEMES.find(([id]) => id === look.theme)[5];
  const swatch = (arg, label, color, on) => `<button type="button" class="swatch" style="--c:${color};--ink-on:${on}" data-act="color" data-arg="${arg}" aria-pressed="${(look.brand ?? '') === arg}">${icon('check')}<span>${label}</span></button>`;
  return swatch('', 'Color del tema', themeBrand, look.theme === 'ultravioleta' || look.theme === 'tiza' ? DARK : LIGHT)
    + BRANDS.map(([name, color, on]) => swatch(name, name, color, on)).join('');
};

const lookPicker = () => `
  <fieldset class="themes" id="themes"><legend>Tema</legend>${themeCards()}</fieldset>
  <fieldset class="colors" id="colors"><legend>Color de tu sistema</legend>${swatches()}</fieldset>`;

const repaint = () => {
  applyLook();
  document.querySelector('#themes').innerHTML = `<legend>Tema</legend>${themeCards()}`;
  document.querySelector('#colors').innerHTML = `<legend>Color de tu sistema</legend>${swatches()}`;
};

const lookActions = {
  theme: (el) => { look.theme = el.dataset.arg; repaint(); },
  color: (el) => { look.brand = el.dataset.arg || null; repaint(); },
};

applyLook();

export { lookPicker, lookActions, saveLook, restoreLook };
