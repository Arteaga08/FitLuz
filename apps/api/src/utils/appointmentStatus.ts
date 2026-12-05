import type { AppointmentStatus, TaskStatus } from '@app/shared';
import { STATUS_LABELS } from '../config/calendar';
import { AppError } from './AppError';

// Terminal states can only go back to "confirmed" (to fix a mistake); they never jump to another terminal state.
const ALLOWED: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  pending_confirmation: ['confirmed', 'attended', 'cancelled', 'no_show'],
  confirmed: ['attended', 'cancelled', 'no_show'],
  attended: ['confirmed'],
  cancelled: ['confirmed'],
  no_show: ['confirmed'],
};

// These two say "the visit already took place", so the appointment must have started.
const NEEDS_STARTED: readonly AppointmentStatus[] = ['attended', 'no_show'];

type TransitionContext = { startAt: Date; now: Date };

const assertAppointmentTransition = (from: AppointmentStatus, to: AppointmentStatus, { startAt, now }: TransitionContext): void => {
  if (from === to) throw new AppError('La cita ya está en ese estado.', 409);
  if (!ALLOWED[from].includes(to)) {
    throw new AppError(`No se puede pasar de «${STATUS_LABELS[from]}» a «${STATUS_LABELS[to]}».`, 409);
  }
  if (NEEDS_STARTED.includes(to) && startAt.getTime() > now.getTime()) {
    throw new AppError('Esta cita todavía no empieza.', 409);
  }
};

const assertTaskTransition = (from: TaskStatus, to: TaskStatus): void => {
  if (from === to) throw new AppError('La tarea ya está en ese estado.', 409);
};

// An attended appointment already happened: it is corrected back to "confirmed", never moved to another date.
const canReschedule = (status: AppointmentStatus): boolean => status !== 'attended';

export { assertAppointmentTransition, assertTaskTransition, canReschedule };
