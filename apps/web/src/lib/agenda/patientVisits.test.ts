import type { CalendarEventDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { splitVisits } from './patientVisits';

const visit = (id: string, startAt: string, kind: CalendarEventDto['kind'] = 'appointment') =>
  ({ id, kind, startAt }) as CalendarEventDto;

const ids = (events: CalendarEventDto[]) => events.map((event) => event.id);

describe('splitVisits', () => {
  const now = new Date('2026-12-10T18:00:00Z');

  it('puts the next one first and the latest past one first', () => {
    // As the API sends them: newest first.
    const { upcoming, past } = splitVisits(
      [
        visit('far', '2026-12-29T15:00:00Z'),
        visit('next', '2026-12-11T15:00:00Z'),
        visit('last', '2026-12-08T15:00:00Z'),
        visit('old', '2026-12-01T15:00:00Z'),
      ],
      now,
    );
    expect(ids(upcoming)).toEqual(['next', 'far']);
    expect(ids(past)).toEqual(['last', 'old']);
  });

  it('counts one that already started as past', () => {
    expect(ids(splitVisits([visit('now', now.toISOString())], now).past)).toEqual(['now']);
  });

  it('leaves tasks out', () => {
    expect(splitVisits([visit('t', '2026-12-29T15:00:00Z', 'task')], now)).toEqual({ upcoming: [], past: [] });
  });
});
