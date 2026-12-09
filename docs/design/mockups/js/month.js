import { icon } from './ui.js';

// December 2026 starts on Tuesday, so the grid runs from Monday 30 November to Sunday 3 January.
const dates = [[30, true], ...Array.from({ length: 31 }, (_, i) => [i + 1, false]), [1, true], [2, true], [3, true]];
const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const VISIBLE = 2;

// The mockup events are indexed from Monday 7 December.
const monthView = (events) => `
  <div class="month">
    ${weekdays.map((d) => `<div class="day-h">${d}</div>`).join('')}
    ${dates.map(([n, outside]) => {
      const list = outside ? [] : events.filter((e) => e[0] + 7 === n);
      const today = !outside && n === 8;
      return `<div class="m-cell ${outside ? 'outside' : ''} ${today ? 'today' : ''}">
        <button type="button" class="m-day" data-act="calView" data-arg="day" aria-label="Ver el día ${n}${list.length ? `, ${list.length} eventos` : ''}">${n}${today ? '<span class="m-today"> · Hoy</span>' : ''}${list.length ? `<span class="m-count">${list.length}</span>` : ''}</button>
        ${list.slice(0, VISIBLE).map(([, hour, name, , color, cls, state, ico]) => `<button type="button" class="ev m-ev ${cls}" style="--tag:${color}" data-act="event" data-arg="${name}" aria-label="${name}, ${hour}, ${state}">${icon(ico)}${name}</button>`).join('')}
        ${list.length > VISIBLE ? `<span class="muted small m-more">${list.length - VISIBLE} más</span>` : ''}
      </div>`;
    }).join('')}
  </div>`;

export { monthView };
