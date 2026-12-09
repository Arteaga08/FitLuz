import { icon } from './ui.js';

const kinds = {
  up: ['ok', 'trend-up', 'Progresaste'],
  same: ['', 'equals', 'Igual'],
  down: ['warn', 'trend-down', 'Bajaste'],
  none: ['', 'minus', 'Sin vez anterior'],
};

const progressChip = (kind) => {
  const [tone, ico, label] = kinds[kind];
  return `<span class="chip ${tone}">${icon(ico)}${label}</span>`;
};

// Sets are [reps, kg, rer]. Weight decides first, then reps, then RER: more load with fewer reps is still progress.
const PRIORITY = [1, 0, 2];

const compareSet = (before, now) => {
  const metric = PRIORITY.find((m) => now[m] !== '' && before[m] !== '' && Number(now[m]) !== Number(before[m]));
  if (metric === undefined) return 0;
  return Math.sign(Number(now[metric]) - Number(before[metric]));
};

// Each working set is compared with the same one from last time.
const compare = (previous, current) => {
  if (!previous.length) return 'none';
  const results = current.map((set, i) => (previous[i] ? compareSet(previous[i], set) : 0));
  const up = results.includes(1);
  if (up === results.includes(-1)) return 'same';
  return up ? 'up' : 'down';
};

const outcomes = {
  up: ['confetti', '¡Felicidades, progresaste en este ejercicio!'],
  same: ['equals', 'Igual que tu vez anterior.'],
  down: ['trend-down', 'Esta vez quedaste por debajo de tu vez anterior.'],
  none: ['check', 'Es tu primer registro de este ejercicio.'],
};

const changes = { 1: ['up', 'trend-up', 'Subió'], 0: ['', 'equals', 'Igual'], '-1': ['down', 'trend-down', 'Bajó'] };

const setText = ([reps, kg, rer]) => `${reps} × ${kg} <small>kg</small>${rer === '' ? '' : `<small class="rer">RER ${rer}</small>`}`;

// Set by set, with the same rule as the verdict, so the table never contradicts the headline.
const setTable = (previous, current) => `
  <table class="versus"><tr><th>Serie</th><th>Antes</th><th>Hoy</th><th>Cambio</th></tr>
  ${current.map((set, i) => {
    const [tone, ico, label] = previous[i] ? changes[compareSet(previous[i], set)] : ['', 'plus', 'Extra'];
    return `<tr><td>${i + 1}</td><td class="muted">${previous[i] ? setText(previous[i]) : '—'}</td><td>${setText(set)}</td><td class="${tone}">${icon(ico)}${label}</td></tr>`;
  }).join('')}</table>`;

// Popup shown when every working set is checked. Only the patient sends a video: the owner is who receives it.
const finishContent = ({ previous, current, name, isOwner }) => {
  const [ico, text] = outcomes[compare(previous, current)];
  const video = isOwner ? '' : `<button type="button" class="btn" data-act="video" data-arg="${name}">${icon('whatsapp-logo')}Mandar video por WhatsApp</button>`;
  return `
  <div class="d-head"><span class="finish-icon">${icon(ico)}</span><div class="spacer"><h2>¡Set terminado!</h2><p class="small">${name}. ${text}</p></div></div>
  <div class="d-body">${previous.length ? setTable(previous, current) : ''}</div>
  <div class="d-foot finish-foot">${video}<button type="button" class="btn primary" data-act="closePopup" autofocus>Continuar</button></div>`;
};

// What stays on the exercise card once the popup is closed.
const finishLine = (previous, current) =>
  `<div class="row wrap">${progressChip(compare(previous, current))}<span class="spacer"></span><button type="button" class="btn ghost" data-act="detail">Ver detalle</button></div>`;

export { compare, progressChip, finishContent, finishLine };
