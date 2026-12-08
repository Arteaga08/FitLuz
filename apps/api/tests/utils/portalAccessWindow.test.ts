import { describe, expect, it } from 'vitest';
import { computeAccessExpiry, nextAppointmentFloor } from '../../src/utils/portalAccessWindow';

// 2026-12-01 12:00 in Mexico City (UTC-6).
const ISSUED_AT = new Date('2026-12-01T18:00:00.000Z');

describe('nextAppointmentFloor', () => {
  it('starts counting appointments on the local day after the invitation', () => {
    expect(nextAppointmentFloor(ISSUED_AT).toISOString()).toBe('2026-12-02T06:00:00.000Z');
  });

  it('uses the local day, not the UTC one', () => {
    // Still December 1st at 22:00 in Mexico City.
    expect(nextAppointmentFloor(new Date('2026-12-02T04:00:00.000Z')).toISOString()).toBe('2026-12-02T06:00:00.000Z');
  });
});

describe('computeAccessExpiry', () => {
  it('ends with the local day of the next appointment', () => {
    const expiry = computeAccessExpiry(ISSUED_AT, new Date('2026-12-02T16:00:00.000Z'));
    expect(expiry.toISOString()).toBe('2026-12-03T06:00:00.000Z');
  });

  it('caps at 60 days without a next appointment', () => {
    expect(computeAccessExpiry(ISSUED_AT, null).toISOString()).toBe('2027-01-30T18:00:00.000Z');
  });

  it('caps at 60 days when the next appointment is further away', () => {
    expect(computeAccessExpiry(ISSUED_AT, new Date('2027-04-01T16:00:00.000Z')).toISOString()).toBe('2027-01-30T18:00:00.000Z');
  });
});
