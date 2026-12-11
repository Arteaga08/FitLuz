import type { CalendarEventDto } from '@app/shared';
import { describe, expect, it, vi } from 'vitest';
import { markAttended } from './markAttended';

const attended = { id: 'e1', status: 'attended', paymentStatus: 'pending' } as CalendarEventDto;
const paid = { ...attended, paymentStatus: 'paid' } as CalendarEventDto;
const api = () => ({ setStatus: vi.fn(async () => attended), setPayment: vi.fn(async () => paid) });

describe('markAttended', () => {
  it('marks it attended and then paid', async () => {
    const calls = api();
    expect(await markAttended('e1', true, calls)).toEqual({ event: paid, paymentFailed: false });
    expect(calls.setStatus).toHaveBeenCalledWith('e1', 'attended');
    expect(calls.setPayment).toHaveBeenCalledWith('e1', 'paid');
  });

  it('leaves the payment pending without a second call', async () => {
    const calls = api();
    expect(await markAttended('e1', false, calls)).toEqual({ event: attended, paymentFailed: false });
    expect(calls.setPayment).not.toHaveBeenCalled();
  });

  it('says the payment failed when the appointment did change', async () => {
    const calls = api();
    calls.setPayment.mockRejectedValue(new Error('network'));
    expect(await markAttended('e1', true, calls)).toEqual({ event: attended, paymentFailed: true });
  });

  it('does not try to collect when the status was refused', async () => {
    const calls = api();
    calls.setStatus.mockRejectedValue(new Error('Esta cita todavía no empieza.'));
    await expect(markAttended('e1', true, calls)).rejects.toThrow('todavía no empieza');
    expect(calls.setPayment).not.toHaveBeenCalled();
  });
});
