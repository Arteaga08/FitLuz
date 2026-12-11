import { icon } from './ui.js';
import { TODAY, LABELS, STATES, WEEKDAYS, nameOf, onDay } from './agendaData.js';

// December 2026 starts on Tuesday, so the grid runs from Monday 30 November to Sunday 3 January.
const dates = [[30, true], ...Array.from({ length: 31 }, (_, i) => [i + 1, false]), [1, true], [2, true], [3, true]];
const VISIBLE = 2;

const eventBtn = (event, compact = false) => {
  const [state, ico, cls] = STATES[event.status];
  const name = nameOf(event);
  const time = event.time && !event.time.endsWith(':00') ? `${event.time} · ` : '';
  const body = compact ? `${icon(ico)}${name}` : `<b>${icon(ico)}<span>${name}</span></b>${time}${event.label}<br>${state}`;
  return `<button type="button" class="ev ${compact ? 'm-ev' : ''} ${cls}" style="--tag:${LABELS[event.label]}" data-act="event" data-arg="${event.id}" ${compact ? `aria-label="${name}, ${event.time || 'todo el día'}, ${state}"` : ''}>${body}</button>`;
};

const monthView = () => `
  <div class="month">
    ${WEEKDAYS.map((d) => `<div class="day-h">${d}</div>`).join('')}
    ${dates.map(([n, outside]) => {
      const list = outside ? [] : onDay(n);
      const today = !outside && n === TODAY;
      return `<div class="m-cell ${outside ? 'outside' : ''} ${today ? 'today' : ''}">
        <button type="button" class="m-day" data-act="calDay" data-arg="${n}" aria-label="Ver el día ${n}${list.length ? `, ${list.length} eventos` : ''}">${n}${today ? '<span class="m-today"> · Hoy</span>' : ''}${list.length ? `<span class="m-count">${list.length}</span>` : ''}</button>
        ${list.slice(0, VISIBLE).map((e) => eventBtn(e, true)).join('')}
        ${list.length > VISIBLE ? `<span class="muted small m-more">${list.length - VISIBLE} más</span>` : ''}
      </div>`;
    }).join('')}
  </div>`;

export { monthView, eventBtn };
