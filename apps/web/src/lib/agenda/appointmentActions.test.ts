import type { CalendarEventDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { appointmentActions, asksPayment, owesPayment } from './appointmentActions';

const startAt = '2026-12-08T17:00:00.000Z';
const before = new Date('2026-12-08T16:59:00.000Z');
const after = new Date(startAt);
const of = (status: CalendarEventDto['status'], changes: Partial<CalendarEventDto> = {}) =>
  ({ kind: 'appointment', status, startAt, feeCents: 70000, paymentStatus: 'pending', ...changes }) as CalendarEventDto;

describe('what an appointment can become', () => {
  it('offers attended and no show only once it started', () => {
    expect(appointmentActions(of('pending_confirmation'), before)).toEqual(['confirm', 'reschedule', 'cancel']);
    expect(appointmentActions(of('pending_confirmation'), after)).toEqual(['confirm', 'attended', 'noShow', 'reschedule', 'cancel']);
    expect(appointmentActions(of('confirmed'), before)).toEqual(['reschedule', 'cancel']);
    expect(appointmentActions(of('confirmed'), after)).toEqual(['attended', 'noShow', 'reschedule', 'cancel']);
  });

  it('lets a closed one go back to confirmed, and move unless attended', () => {
    expect(appointmentActions(of('attended'), after)).toEqual(['reconfirm']);
    expect(appointmentActions(of('cancelled'), before)).toEqual(['reconfirm', 'reschedule']);
    expect(appointmentActions(of('no_show'), after)).toEqual(['reconfirm', 'reschedule']);
  });
});

describe('payment', () => {
  it('asks about it only when there is something to collect', () => {
    expect(asksPayment(of('confirmed'))).toBe(true);
    expect(asksPayment(of('confirmed', { feeCents: 0 }))).toBe(false);
    expect(asksPayment(of('confirmed', { paymentStatus: 'paid' }))).toBe(false);
  });

  it('is owed only for attended, unpaid appointments with a fee', () => {
    expect(owesPayment(of('attended'))).toBe(true);
    expect(owesPayment(of('confirmed'))).toBe(false);
    expect(owesPayment(of('attended', { feeCents: 0 }))).toBe(false);
    expect(owesPayment(of('attended', { paymentStatus: 'paid' }))).toBe(false);
  });
});
