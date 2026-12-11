import { icon, btn } from './ui.js';
import { monthView, eventBtn } from './month.js';
import { TODAY, WEEKDAYS, LONG_WEEKDAYS, weekdayOf, onDay } from './agendaData.js';

const WEEK = [7, 8, 9, 10, 11, 12, 13];
const HOURS = Array.from({ length: 14 }, (_, i) => `${String(i + 7).padStart(2, '0')}:00`);

const head = (day) => `<div class="day-h ${day === TODAY ? 'today' : ''}">${WEEKDAYS[weekdayOf(day)]} ${day}${day === TODAY ? ' · Hoy' : ''}</div>`;

const cell = (day, hour) => {
  const inside = onDay(day).filter((e) => e.time && e.time.slice(0, 2) === hour.slice(0, 2));
  const empty = `<button type="button" class="slot" data-act="newAppointment" data-arg="${day}|${hour}" ${day < TODAY ? 'disabled' : ''} aria-label="Nueva cita, ${WEEKDAYS[weekdayOf(day)]} ${day} a las ${hour}"></button>`;
  return `<div class="cell">${inside.length ? inside.map((e) => eventBtn(e)).join('') : empty}</div>`;
};

// The day view is the same grid with a single column, so empty hours can be tapped on a phone too.
const grid = (days, mode = '') => `
  <div class="week ${mode}" style="--days:${days.length}">
    <div class="day-h"></div>${days.map(head).join('')}
    <div class="hour all-day">Todo el día</div>${days.map((day) => `<div class="cell all-day">${onDay(day).filter((e) => !e.time).map((e) => eventBtn(e)).join('')}</div>`).join('')}
    ${HOURS.map((hour) => `<div class="hour">${hour}</div>${days.map((day) => cell(day, hour)).join('')}`).join('')}
  </div>`;

const views = [['day', 'Día'], ['week', 'Semana'], ['month', 'Mes']];
const title = (view, day) => ({ day: `${LONG_WEEKDAYS[weekdayOf(day)]} ${day} de diciembre`, week: '7 al 13 de diciembre', month: 'Diciembre de 2026' })[view];

const calendar = (view = 'week', day = TODAY) => `
<div class="stack">
  <div class="row wrap">
    ${btn('Hoy', { act: 'calToday' })}${btn('', { kind: 'ghost icon', ico: 'caret-left' }).replace('<button', '<button aria-label="Anterior"')}${btn('', { kind: 'ghost icon', ico: 'caret-right' }).replace('<button', '<button aria-label="Siguiente"')}
    <h2>${title(view, day)}</h2><span class="spacer"></span>
    <div class="seg">${views.map(([id, label]) => `<button type="button" aria-pressed="${id === view}" data-act="calView" data-arg="${id}">${label}</button>`).join('')}</div>
  </div>
  ${view === 'month' ? monthView() : view === 'day' ? grid([day], 'single') : grid(WEEK, 'full') + grid([day], 'single phone')}
</div>`;

export { calendar };
