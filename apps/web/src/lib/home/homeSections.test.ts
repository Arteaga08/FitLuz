import type { CalendarEventDto, EventStatus } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { daysLeft, homeActions } from './homeSections';

const now = new Date('2026-12-08T18:00:00Z');
const past = '2026-12-08T17:00:00.000Z';
const later = '2026-12-08T23:00:00.000Z';
const at = (status: EventStatus, startAt: string) => ({ status, startAt }) as CalendarEventDto;

describe('homeActions', () => {
  it('asks to confirm what is pending, whether it started or not', () => {
    expect(homeActions(at('pending_confirmation', later), now)).toEqual({ main: 'confirm', whatsapp: true });
    expect(homeActions(at('pending_confirmation', past), now)).toEqual({ main: 'confirm', whatsapp: true });
  });

  it('offers "attended" only once a confirmed appointment started', () => {
    expect(homeActions(at('confirmed', past), now)).toEqual({ main: 'attended', whatsapp: true });
    expect(homeActions(at('confirmed', later), now)).toEqual({ main: null, whatsapp: true });
  });

  it('leaves nothing to do on a closed appointment', () => {
    for (const status of ['attended', 'cancelled', 'no_show'] as const) {
      expect(homeActions(at(status, past), now)).toEqual({ main: null, whatsapp: false });
    }
  });
});

describe('daysLeft', () => {
  it('counts calendar days from today to the end of the plan', () => {
    expect(daysLeft('2026-12-12', '2026-12-08')).toBe(4);
    expect(daysLeft('2026-12-08', '2026-12-08')).toBe(0);
    expect(daysLeft('2027-01-02', '2026-12-31')).toBe(2);
  });
});
