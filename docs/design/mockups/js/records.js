import { icon, btn } from './ui.js';
import { progressChip } from './progress.js';
import { popup, closePopup } from './popup.js';
import { workouts } from './sessions.js';

// Mockup calendar: December 2026, today is Tuesday 8. Day numbers below 1 fall in November.
const TODAY = 8;
const schedule = ['Empuje', 'Pierna', '', 'Empuje', 'Pierna', '', ''];
// The owner's week comes from her routines, and a day may hold more than one.
const ownerSchedule = () => Array.from({ length: 7 }, (_, i) => workouts.filter((w) => w.days.includes(i)).map((w) => w.name).join(' · '));
const sessions = [
  [7, 'Empuje', '17:05 a 17:57 · 52 min', [['Press de banca', 'up', '10 × 30 kg, 10 × 30 kg, 9 × 30 kg'], ['Press militar', 'same', '12 × 15 kg, 11 × 15 kg, 10 × 15 kg']]],
  [5, 'Tirón', '11:10 a 11:57 · 47 min', [['Remo con barra', 'up', '10 × 35 kg, 10 × 35 kg, 10 × 35 kg'], ['Jalón al pecho', 'down', '10 × 35 kg, 9 × 35 kg, 8 × 35 kg']]],
  [3, 'Empuje', '17:02 a 17:57 · 55 min', [['Press de banca', 'same', '10 × 27.5 kg, 9 × 27.5 kg, 8 × 27.5 kg'], ['Press militar', 'up', '12 × 15 kg, 11 × 15 kg, 10 × 15 kg']]],
  [1, 'Pierna', '10:58 a 12:02 · 1 h 4 min', [['Sentadilla con barra', 'none', '10 × 40 kg, 10 × 45 kg, 8 × 45 kg'], ['Peso muerto rumano', 'none', '12 × 30 kg, 12 × 30 kg, 11 × 30 kg']]],
];

const format = (day, options) => new Date(2026, 11, day).toLocaleDateString('es-MX', options);
const long = (day) => {
  const text = format(day, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  return text[0].toUpperCase() + text.slice(1);
};

const filterBar = (view, day) => `
  <div class="row wrap filter">${btn('Elegir día', { ico: 'calendar-blank', act: 'pickDay', arg: view })}
    ${day ? btn(view === 'week' ? 'Esta semana' : 'Ver todos', { kind: 'ghost', act: 'chooseDay', arg: `${view}:` }) : ''}</div>`;

const weekBox = (chosen, owner) => {
  const plan = owner ? ownerSchedule() : schedule;
  const monday = (chosen || TODAY) - ((chosen || TODAY) % 7);
  const days = Array.from({ length: 7 }, (_, i) => monday + i);
  return `
  <p class="strong">Del ${format(days[0], { day: 'numeric', month: 'long' })} al ${format(days[6], { day: 'numeric', month: 'long', year: 'numeric' })}</p>
  ${filterBar('week', chosen)}
  <section class="ex">${days.map((day, i) => `<div class="line ${day === chosen ? 'chosen' : ''}"><span class="spacer"><span class="strong">${long(day)}</span><br><span class="muted small">${plan[i] || 'Descanso'}</span></span>${sessions.some(([d]) => d === day) ? '<span class="chip">Hecho</span>' : ''}${day === TODAY ? '<span class="chip ok">Hoy</span>' : ''}</div>`).join('')}</section>`;
};

const historyBox = (chosen) => {
  const list = chosen ? sessions.filter(([day]) => day === chosen) : sessions;
  return `
  <p class="strong">${chosen ? `${long(chosen)} de 2026` : 'Del 9 de noviembre al 8 de diciembre de 2026'}</p>
  ${filterBar('history', chosen)}
  ${list.length ? '' : '<p class="muted">No hay entrenamiento registrado ese día.</p>'}
  ${list.map(([day, name, duration, exercises], i) => `<details class="ex" ${i ? '' : 'open'}><summary><span class="spacer"><span class="strong">${long(day)}</span><br><span class="muted small">${name} · ${duration}</span></span>${icon('caret-down')}</summary>${exercises.map(([title, kind, done]) => `<div class="line"><span class="spacer">${title}<br><span class="muted small">${done}</span></span>${progressChip(kind)}</div>`).join('')}</details>`).join('')}`;
};

const boxes = { week: weekBox, history: historyBox };

const dayPicker = (view) => `
  <div class="d-head"><h2 class="spacer">Diciembre de 2026</h2></div>
  <div class="d-body"><div class="picker">
    ${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<span class="muted small">${d}</span>`).join('')}<span></span>
    ${Array.from({ length: 31 }, (_, i) => i + 1).map((day) => {
      const done = sessions.some(([d]) => d === day);
      const future = view === 'history' && day > TODAY;
      return `<button type="button" class="pick ${day === TODAY ? 'today' : ''}" data-act="chooseDay" data-arg="${view}:${day}" ${future ? 'disabled' : ''} aria-label="${long(day)}${done ? ', con entrenamiento' : ''}">${day}${done ? icon('barbell') : ''}</button>`;
    }).join('')}
  </div></div>
  <div class="d-foot">${btn('Cancelar', { act: 'closePopup' })}</div>`;

const wrap = (view, title, tabs, owner = false) => `
  <div class="log-head"><h2>${title}</h2>${tabs ?? ''}</div>
  <div class="records" data-view="${view}" data-owner="${owner ? 1 : ''}">${boxes[view](undefined, owner)}</div>`;

const weekView = (tabs, owner) => wrap('week', 'Tu semana', tabs, owner);
const historyView = (tabs) => wrap('history', 'Historial', tabs);

const recordActions = {
  pickDay: (el) => popup(dayPicker(el.dataset.arg)),
  chooseDay: (el) => {
    const [view, day] = el.dataset.arg.split(':');
    closePopup();
    const box = document.querySelector(`.records[data-view="${view}"]`);
    box.innerHTML = boxes[view](Number(day) || undefined, Boolean(box.dataset.owner));
  },
};

export { weekView, historyView, recordActions };
