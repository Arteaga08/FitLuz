import type { AppointmentStatus, TaskStatus } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { APPOINTMENT_STATUSES } from '../../src/config/calendar';
import { AppError } from '../../src/utils/AppError';
import { assertAppointmentTransition, assertTaskTransition, canReschedule } from '../../src/utils/appointmentStatus';

const now = new Date('2026-12-10T12:00:00.000Z');
const past = new Date('2026-12-09T12:00:00.000Z');
const future = new Date('2026-12-11T12:00:00.000Z');

const attempt = (from: AppointmentStatus, to: AppointmentStatus, startAt: Date = past) => () =>
  assertAppointmentTransition(from, to, { startAt, now });

const rejects = (run: () => void, message?: string | RegExp) => {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).statusCode).toBe(409);
    if (message) expect((error as AppError).message).toMatch(message);
    return;
  }
  throw new Error('expected a 409 AppError');
};

describe('assertAppointmentTransition', () => {
  it.each([
    ['pending_confirmation', 'confirmed'],
    ['pending_confirmation', 'attended'],
    ['pending_confirmation', 'cancelled'],
    ['pending_confirmation', 'no_show'],
    ['confirmed', 'attended'],
    ['confirmed', 'cancelled'],
    ['confirmed', 'no_show'],
    ['attended', 'confirmed'],
    ['cancelled', 'confirmed'],
    ['no_show', 'confirmed'],
  ] as const)('allows %s -> %s', (from, to) => {
    expect(attempt(from, to)).not.toThrow();
  });

  it('never goes back to pending_confirmation, from any state', () => {
    for (const from of APPOINTMENT_STATUSES.filter((status) => status !== 'pending_confirmation')) {
      rejects(attempt(from, 'pending_confirmation'), /No se puede pasar de/);
    }
  });

  it('does not jump between terminal states', () => {
    const terminal = ['attended', 'cancelled', 'no_show'] as const;
    for (const from of terminal) {
      for (const to of terminal.filter((status) => status !== from)) {
        rejects(attempt(from, to), /No se puede pasar de/);
      }
    }
  });

  it('rejects the same state with its own message', () => {
    for (const status of APPOINTMENT_STATUSES) rejects(attempt(status, status), 'La cita ya está en ese estado.');
  });

  it('names both states in Spanish in the generic message', () => {
    rejects(attempt('attended', 'no_show'), 'No se puede pasar de «Atendida» a «No asistió».');
  });

  it('only lets attended and no_show happen once the appointment has started', () => {
    rejects(attempt('confirmed', 'attended', future), 'Esta cita todavía no empieza.');
    rejects(attempt('pending_confirmation', 'no_show', future), 'Esta cita todavía no empieza.');
    expect(attempt('confirmed', 'attended', now)).not.toThrow();
  });

  it('lets a future appointment be confirmed or cancelled', () => {
    expect(attempt('pending_confirmation', 'confirmed', future)).not.toThrow();
    expect(attempt('confirmed', 'cancelled', future)).not.toThrow();
  });
});

describe('canReschedule', () => {
  it('is false only for attended', () => {
    for (const status of APPOINTMENT_STATUSES) expect(canReschedule(status)).toBe(status !== 'attended');
  });
});

describe('assertTaskTransition', () => {
  it('toggles between open and done', () => {
    expect(() => assertTaskTransition('open', 'done')).not.toThrow();
    expect(() => assertTaskTransition('done', 'open')).not.toThrow();
  });

  it.each(['open', 'done'] as TaskStatus[])('rejects staying in %s', (status) => {
    rejects(() => assertTaskTransition(status, status), 'La tarea ya está en ese estado.');
  });
});
