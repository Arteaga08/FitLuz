import type { CalendarEventDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { gridLayout, monthCell } from './layout';

const event = (id: string, day: string, time: string | null): CalendarEventDto =>
  ({
    id,
    date: day,
    allDay: time === null,
    // Mexico City is six hours behind UTC.
    startAt: new Date(`${day}T${time ?? '00:00'}:00-06:00`).toISOString(),
  }) as CalendarEventDto;

const ids = (events: CalendarEventDto[] = []) => events.map((item) => item.id);

describe('gridLayout', () => {
  it('goes from 07:00 to 20:00 when nothing falls outside', () => {
    const { hours } = gridLayout([], ['2026-12-08']);
    expect([hours.at(0), hours.at(-1), hours.length]).toEqual([7, 20, 14]);
  });

  it('puts each event in the row of its hour and the ones without time on top', () => {
    const events = [event('todo', '2026-12-08', null), event('a', '2026-12-08', '11:00'), event('b', '2026-12-08', '11:45')];
    const grid = gridLayout(events, ['2026-12-08']);
    expect(ids(grid.allDay('2026-12-08'))).toEqual(['todo']);
    expect(ids(grid.at('2026-12-08', 11))).toEqual(['a', 'b']);
    expect(grid.at('2026-12-08', 12)).toEqual([]);
  });

  it('grows to show an event before or after the usual hours', () => {
    const { hours } = gridLayout([event('a', '2026-12-08', '06:15'), event('b', '2026-12-09', '22:00')], ['2026-12-08', '2026-12-09']);
    expect([hours.at(0), hours.at(-1)]).toEqual([6, 22]);
  });

  it('ignores events of days that are not on screen', () => {
    const { hours } = gridLayout([event('a', '2026-12-09', '06:00')], ['2026-12-08']);
    expect(hours.at(0)).toBe(7);
  });
});

describe('monthCell', () => {
  it('shows two events of the day and counts the rest', () => {
    const events = [event('a', '2026-12-08', '09:00'), event('b', '2026-12-08', '10:00'), event('c', '2026-12-08', '11:00'), event('d', '2026-12-09', '11:00')];
    const cell = monthCell(events, '2026-12-08');
    expect(ids(cell.visible)).toEqual(['a', 'b']);
    expect([cell.total, cell.more]).toEqual([3, 1]);
  });
});
