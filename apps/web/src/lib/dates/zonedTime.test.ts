import { describe, expect, it } from 'vitest';
import { toZonedInstant, zonedParts } from './zonedTime';

describe('zonedParts', () => {
  it('reads the day and time of the practice, not of the computer', () => {
    expect(zonedParts('2026-12-10T05:30:00.000Z')).toEqual({ day: '2026-12-09', time: '23:30' });
    expect(zonedParts('2026-12-10T06:00:00.000Z')).toEqual({ day: '2026-12-10', time: '00:00' });
  });
});

describe('toZonedInstant', () => {
  it('writes the instant with the offset of Mexico City', () => {
    expect(toZonedInstant('2026-12-10', '11:30')).toBe('2026-12-10T11:30-06:00');
  });

  it('takes the offset from the zone rules, so older summer dates keep theirs', () => {
    expect(toZonedInstant('2022-07-01', '11:30')).toBe('2022-07-01T11:30-05:00');
  });

  it('round-trips with zonedParts', () => {
    expect(zonedParts(toZonedInstant('2026-12-31', '23:45'))).toEqual({ day: '2026-12-31', time: '23:45' });
  });
});
