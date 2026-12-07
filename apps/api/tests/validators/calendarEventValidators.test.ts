import type Joi from 'joi';
import { describe, expect, it } from 'vitest';
import { createCalendarLabelSchema, updateCalendarLabelSchema } from '../../src/validators/calendarLabelValidators';
import {
  changeStatusSchema,
  createCalendarEventSchema,
  markPaymentSchema,
  rangeQuerySchema,
  rescheduleSchema,
  updateCalendarEventSchema,
} from '../../src/validators/calendarEventValidators';
import { listChargesQuerySchema } from '../../src/validators/chargeValidators';

const run = (schema: Joi.ObjectSchema, value: unknown) => schema.validate(value, { abortEarly: false, stripUnknown: true, convert: true });
const messageOf = (schema: Joi.ObjectSchema, value: unknown) => run(schema, value).error?.details.map((d) => d.message).join(' ');
const ID = 'a'.repeat(24);
const appointment = (overrides: Record<string, unknown> = {}) => ({
  kind: 'appointment',
  patientId: ID,
  labelId: ID,
  startAt: '2026-12-10T10:00:00-06:00',
  endAt: '2026-12-10T11:00:00-06:00',
  ...overrides,
});
const task = (overrides: Record<string, unknown> = {}) => ({ kind: 'task', labelId: ID, title: 'Llamar', date: '2026-12-10', ...overrides });

describe('createCalendarLabelSchema / updateCalendarLabelSchema', () => {
  it('asks for a name and validates the color', () => {
    expect(messageOf(createCalendarLabelSchema, {})).toBe('Escribe el nombre de la etiqueta.');
    expect(messageOf(createCalendarLabelSchema, { name: 'Ok', color: 'rojo' })).toBe('Elige un color válido.');
    expect(run(createCalendarLabelSchema, { name: ' Ok ', color: '#AABBCC' }).value).toEqual({ name: 'Ok', color: '#AABBCC' });
    expect(messageOf(createCalendarLabelSchema, { name: 'x'.repeat(41) })).toContain('máximo 40');
  });

  it('requires at least one field on update', () => {
    expect(messageOf(updateCalendarLabelSchema, {})).toBe('No hay cambios que guardar.');
    expect(run(updateCalendarLabelSchema, { active: false }).error).toBeUndefined();
  });
});

describe('createCalendarEventSchema — appointments', () => {
  it('accepts an appointment with offset and Z instants', () => {
    expect(run(createCalendarEventSchema, appointment()).error).toBeUndefined();
    expect(run(createCalendarEventSchema, appointment({ startAt: '2026-12-10T16:00:00Z', endAt: '2026-12-10T17:00:00.000Z' })).error).toBeUndefined();
  });

  it('rejects a time without a zone with a plain message', () => {
    expect(messageOf(createCalendarEventSchema, appointment({ startAt: '2026-12-10T10:00:00' }))).toBe('Indica la hora con zona horaria.');
  });

  it('rejects impossible dates and garbage', () => {
    expect(messageOf(createCalendarEventSchema, appointment({ startAt: '2026-02-30T10:00:00Z' }))).toBe('Revisa la fecha y la hora.');
    expect(messageOf(createCalendarEventSchema, appointment({ endAt: 'mañana' }))).toBe('Revisa la fecha y la hora.');
  });

  it('asks for what is missing', () => {
    expect(messageOf(createCalendarEventSchema, { kind: 'appointment' })).toBe(
      'Elige una etiqueta. Elige un paciente. Escribe la fecha y la hora de inicio. Escribe la hora de fin.',
    );
    expect(messageOf(createCalendarEventSchema, {})).toContain('Elige si es una cita o una tarea.');
  });

  it('rejects decimal and negative fees, accepts 0', () => {
    const message = 'Revisa el monto: debe ser una cantidad en centavos, sin decimales.';
    expect(messageOf(createCalendarEventSchema, appointment({ feeCents: 80.5 }))).toBe(message);
    expect(messageOf(createCalendarEventSchema, appointment({ feeCents: -1 }))).toBe(message);
    expect(run(createCalendarEventSchema, appointment({ feeCents: 0 })).error).toBeUndefined();
  });

  it('rejects a title over 120 and markup in title or notes', () => {
    expect(messageOf(createCalendarEventSchema, appointment({ title: 'x'.repeat(121) }))).toContain('máximo 120');
    expect(messageOf(createCalendarEventSchema, appointment({ title: '<b>Hola</b>' }))).toBe('No uses etiquetas ni código HTML en este campo.');
    expect(messageOf(createCalendarEventSchema, appointment({ notes: '<script>x</script>' }))).toBe('No uses etiquetas ni código HTML en este campo.');
  });

  it('allows an empty title and drops what the client may not set', () => {
    const { value, error } = run(
      createCalendarEventSchema,
      appointment({ title: '', status: 'attended', paymentStatus: 'paid', paidAt: '2026-01-01', reminder: { leadSentAt: 'x' } }),
    );
    expect(error).toBeUndefined();
    expect(value).not.toHaveProperty('status');
    expect(value).not.toHaveProperty('paymentStatus');
    expect(value).not.toHaveProperty('paidAt');
    expect(value).not.toHaveProperty('reminder');
  });

  it('forbids a day on an appointment', () => {
    expect(messageOf(createCalendarEventSchema, appointment({ date: '2026-12-10' }))).toBe('Las citas se programan con fecha y hora, no con un día.');
  });
});

describe('createCalendarEventSchema — tasks', () => {
  it('accepts a task with a day or with a time, patient optional', () => {
    expect(run(createCalendarEventSchema, task()).error).toBeUndefined();
    expect(run(createCalendarEventSchema, task({ date: undefined, startAt: '2026-12-10T09:00:00-06:00', patientId: ID })).error).toBeUndefined();
  });

  it('needs the day or the time, never both nor neither', () => {
    const message = 'Indica el día o la hora de la tarea, no ambos.';
    expect(messageOf(createCalendarEventSchema, task({ startAt: '2026-12-10T09:00:00Z' }))).toBe(message);
    expect(messageOf(createCalendarEventSchema, task({ date: undefined }))).toBe(message);
  });

  it('requires a title and rejects impossible days', () => {
    expect(messageOf(createCalendarEventSchema, task({ title: '' }))).toBe('Escribe el título.');
    expect(messageOf(createCalendarEventSchema, task({ title: undefined }))).toBe('Escribe el título.');
    expect(messageOf(createCalendarEventSchema, task({ date: '2026-02-30' }))).toBe('Escribe una fecha válida.');
  });

  it('forbids fee and end time on a task', () => {
    expect(messageOf(createCalendarEventSchema, task({ feeCents: 100 }))).toBe('Las tareas no llevan monto.');
    expect(messageOf(createCalendarEventSchema, task({ endAt: '2026-12-10T10:00:00Z' }))).toBe('Las tareas no llevan hora de fin.');
  });
});

describe('updateCalendarEventSchema', () => {
  it('requires at least one editable field', () => {
    expect(messageOf(updateCalendarEventSchema, {})).toBe('No hay cambios que guardar.');
    expect(messageOf(updateCalendarEventSchema, { kind: 'task', patientId: ID, status: 'done' })).toBe('No hay cambios que guardar.');
  });

  it('strips kind, patientId and status', () => {
    const { value } = run(updateCalendarEventSchema, { title: 'Nuevo', kind: 'task', patientId: ID, status: 'done' });
    expect(value).toEqual({ title: 'Nuevo' });
  });

  it('rejects day and time together and validates the fee', () => {
    expect(messageOf(updateCalendarEventSchema, { date: '2026-12-10', startAt: '2026-12-10T09:00:00Z' })).toBe(
      'Indica el día o la hora de la tarea, no ambos.',
    );
    expect(messageOf(updateCalendarEventSchema, { feeCents: 1.5 })).toContain('Revisa el monto');
  });
});

describe('changeStatusSchema, rescheduleSchema, markPaymentSchema', () => {
  it('accepts appointment and task states only', () => {
    for (const status of ['pending_confirmation', 'confirmed', 'attended', 'cancelled', 'no_show', 'open', 'done']) {
      expect(run(changeStatusSchema, { status }).error).toBeUndefined();
    }
    expect(messageOf(changeStatusSchema, { status: 'paid' })).toBe('Elige un estado válido.');
    expect(messageOf(changeStatusSchema, {})).toBe('Elige un estado válido.');
  });

  it('reschedule needs both instants with zone', () => {
    expect(messageOf(rescheduleSchema, {})).toBe('Escribe la fecha y la hora de inicio. Escribe la hora de fin.');
    expect(messageOf(rescheduleSchema, { startAt: '2026-12-10T10:00', endAt: '2026-12-10T11:00:00Z' })).toBe('Indica la hora con zona horaria.');
  });

  it('payment is paid or pending', () => {
    expect(run(markPaymentSchema, { status: 'paid' }).error).toBeUndefined();
    expect(messageOf(markPaymentSchema, { status: 'maybe' })).toBe('Indica si el cobro está pagado o pendiente.');
  });
});

describe('rangeQuerySchema', () => {
  it('needs both days, real ones, in order', () => {
    expect(run(rangeQuerySchema, { from: '2026-12-01', to: '2026-12-31' }).error).toBeUndefined();
    expect(messageOf(rangeQuerySchema, {})).toBe('Elige desde qué día quieres ver la agenda. Elige hasta qué día quieres ver la agenda.');
    expect(messageOf(rangeQuerySchema, { from: '2026-02-30', to: '2026-03-01' })).toBe('Escribe una fecha válida.');
    expect(messageOf(rangeQuerySchema, { from: '2026-12-31', to: '2026-12-01' })).toBe('La fecha de inicio no puede ser posterior a la de fin.');
  });

  it('validates kind and patientId filters', () => {
    expect(messageOf(rangeQuerySchema, { from: '2026-12-01', to: '2026-12-02', kind: 'x' })).toBe('Revisa los filtros de la búsqueda.');
    expect(messageOf(rangeQuerySchema, { from: '2026-12-01', to: '2026-12-02', patientId: 'nope' })).toBe('Revisa los filtros de la búsqueda.');
  });
});

describe('listChargesQuerySchema', () => {
  it('accepts the filters and rejects bad ones', () => {
    expect(run(listChargesQuerySchema, { status: 'pending', patientId: ID, from: '2026-12-01', to: '2026-12-31', page: '2', limit: '10' }).error).toBeUndefined();
    expect(messageOf(listChargesQuerySchema, { status: 'x' })).toBe('Revisa el filtro de estado del cobro.');
    expect(messageOf(listChargesQuerySchema, { from: '2026-12-31', to: '2026-12-01' })).toBe('La fecha de inicio no puede ser posterior a la de fin.');
    expect(messageOf(listChargesQuerySchema, { page: 'x' })).toBe('Revisa los filtros de la búsqueda.');
  });
});
