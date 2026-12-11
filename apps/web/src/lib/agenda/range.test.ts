import { describe, expect, it } from 'vitest';
import { agendaRange, agendaTitle, isCalendarDay, shiftDay } from './range';

describe('agendaRange', () => {
  it('is one day in the day view', () => {
    expect(agendaRange('dia', '2026-12-08')).toEqual({ from: '2026-12-08', to: '2026-12-08', days: ['2026-12-08'] });
  });

  it('runs Monday to Sunday in the week view', () => {
    const range = agendaRange('semana', '2026-12-13');
    expect([range.from, range.to, range.days.length]).toEqual(['2026-12-07', '2026-12-13', 7]);
  });

  it('is six whole weeks around the month', () => {
    const range = agendaRange('mes', '2026-12-08');
    expect([range.from, range.to, range.days.length]).toEqual(['2026-11-30', '2027-01-10', 42]);
  });
});

describe('shiftDay', () => {
  it('moves by a day, a week or a month', () => {
    expect(shiftDay('dia', '2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('semana', '2026-12-08', -1)).toBe('2026-12-01');
    expect(shiftDay('mes', '2026-01-31', 1)).toBe('2026-02-28');
  });
});

describe('agendaTitle', () => {
  it('names the day, the week and the month', () => {
    expect(agendaTitle('dia', '2026-12-08')).toBe('Martes 8 de diciembre');
    expect(agendaTitle('semana', '2026-12-08')).toBe('7 al 13 de diciembre');
    expect(agendaTitle('mes', '2026-12-08')).toBe('Diciembre de 2026');
  });

  it('names both months when the week crosses them', () => {
    expect(agendaTitle('semana', '2026-12-30')).toBe('28 de diciembre al 3 de enero');
  });
});

describe('isCalendarDay', () => {
  it('rejects what is not a real day', () => {
    expect(isCalendarDay('2026-12-08')).toBe(true);
    for (const value of ['2026-02-30', 'mañana', '', null]) expect(isCalendarDay(value)).toBe(false);
  });
});
