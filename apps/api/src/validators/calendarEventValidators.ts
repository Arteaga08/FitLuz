import Joi from 'joi';
import { APPOINTMENT_STATUSES, EVENT_NOTES_MAX, EVENT_TITLE_MAX, FEE_MAX_CENTS, PAYMENT_STATUSES, TASK_STATUSES } from '../config/calendar';
import { parseCalendarDay } from '../utils/calendarDay';
import { calendarDayField } from './calendarDayFields';
import { text } from './planShapeValidators';

const HEX_ID_PATTERN = /^[a-f0-9]{24}$/i;
// An instant is only accepted with an explicit zone ("Z" or "±hh:mm"): a bare local time is ambiguous.
const INSTANT_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/i;
const INSTANT_WITHOUT_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?$/;

const instant = Joi.string()
  .custom((value: string, helpers) => {
    if (INSTANT_WITHOUT_ZONE.test(value)) return helpers.error('instant.zone');
    // Date.parse rolls 2026-02-30 over to March, so the calendar day is checked on its own.
    if (!INSTANT_WITH_ZONE.test(value) || !parseCalendarDay(value.slice(0, 10)) || Number.isNaN(Date.parse(value))) {
      return helpers.error('instant.invalid');
    }
    return value;
  })
  .messages({
    'string.base': 'Revisa la fecha y la hora.',
    'string.empty': 'Revisa la fecha y la hora.',
    'instant.zone': 'Indica la hora con zona horaria.',
    'instant.invalid': 'Revisa la fecha y la hora.',
  });

const idField = (message: string) => Joi.string().pattern(HEX_ID_PATTERN).messages({ '*': message });
const labelId = idField('Elige una etiqueta válida.');
const patientId = idField('Elige un paciente válido.');

const feeCents = Joi.number()
  .integer()
  .min(0)
  .max(FEE_MAX_CENTS)
  .messages({ '*': 'Revisa el monto: debe ser una cantidad en centavos, sin decimales.' });

const title = text(EVENT_TITLE_MAX, 'el título');
const notes = text(EVENT_NOTES_MAX, 'las notas');

const TASK_TIME_MESSAGE = 'Indica el día o la hora de la tarea, no ambos.';
const only = (kind: 'appointment' | 'task', schema: Joi.Schema, message: string) =>
  Joi.when('kind', { is: kind, then: schema, otherwise: Joi.forbidden().messages({ '*': message }) });

// One body for both kinds: the fields that belong to only one of them are forbidden for the other.
// status, paymentStatus, paidAt and reminder are not here: stripUnknown drops them.
const createCalendarEventSchema = Joi.object({
  kind: Joi.string().valid('appointment', 'task').required().messages({ '*': 'Elige si es una cita o una tarea.' }),
  labelId: labelId.required().messages({ 'any.required': 'Elige una etiqueta.' }),
  patientId: Joi.when('kind', {
    is: 'appointment',
    then: patientId.required().messages({ 'any.required': 'Elige un paciente.' }),
    otherwise: patientId,
  }),
  title: Joi.when('kind', { is: 'task', then: text(EVENT_TITLE_MAX, 'el título', { required: true }), otherwise: title }),
  notes,
  startAt: Joi.when('kind', {
    is: 'appointment',
    then: instant.required().messages({ 'any.required': 'Escribe la fecha y la hora de inicio.' }),
    otherwise: instant,
  }),
  endAt: only('appointment', instant.required().messages({ 'any.required': 'Escribe la hora de fin.' }), 'Las tareas no llevan hora de fin.'),
  feeCents: only('appointment', feeCents, 'Las tareas no llevan monto.'),
  date: only('task', calendarDayField, 'Las citas se programan con fecha y hora, no con un día.'),
}).custom((value: { kind: string; date?: string; startAt?: string }, helpers) =>
  value.kind === 'task' && (value.date === undefined) === (value.startAt === undefined) ? helpers.message({ custom: TASK_TIME_MESSAGE }) : value,
);

// kind, patientId and status are not editable (stripped). The service refuses dates on an appointment: they
// change by rescheduling.
const updateCalendarEventSchema = Joi.object({
  labelId,
  title,
  notes,
  feeCents,
  date: calendarDayField,
  startAt: instant,
})
  .oxor('date', 'startAt')
  .min(1)
  .messages({ 'object.min': 'No hay cambios que guardar.', 'object.oxor': TASK_TIME_MESSAGE });

const changeStatusSchema = Joi.object({
  status: Joi.string()
    .valid(...new Set([...APPOINTMENT_STATUSES, ...TASK_STATUSES]))
    .required()
    .messages({ '*': 'Elige un estado válido.' }),
});

const rescheduleSchema = Joi.object({
  startAt: instant.required().messages({ 'any.required': 'Escribe la fecha y la hora de inicio.' }),
  endAt: instant.required().messages({ 'any.required': 'Escribe la hora de fin.' }),
});

const markPaymentSchema = Joi.object({
  status: Joi.string()
    .valid(...PAYMENT_STATUSES)
    .required()
    .messages({ '*': 'Indica si el cobro está pagado o pendiente.' }),
});

const BAD_FILTERS = 'Revisa los filtros de la búsqueda.';
const BAD_RANGE = 'La fecha de inicio no puede ser posterior a la de fin.';

const rangeQuerySchema = Joi.object({
  from: calendarDayField.required().messages({ 'any.required': 'Elige desde qué día quieres ver la agenda.' }),
  to: calendarDayField.required().messages({ 'any.required': 'Elige hasta qué día quieres ver la agenda.' }),
  kind: Joi.string().valid('appointment', 'task').messages({ '*': BAD_FILTERS }),
  patientId: idField(BAD_FILTERS),
}).custom((value: { from: string; to: string }, helpers) => (value.from > value.to ? helpers.message({ custom: BAD_RANGE }) : value));

// page and limit stay strings on purpose: parseListQuery only reads strings.
const patientEventsQuerySchema = Joi.object({
  page: Joi.string().pattern(/^\d{1,6}$/).messages({ '*': BAD_FILTERS }),
  limit: Joi.string().pattern(/^\d{1,3}$/).messages({ '*': BAD_FILTERS }),
});

export {
  changeStatusSchema,
  createCalendarEventSchema,
  markPaymentSchema,
  patientEventsQuerySchema,
  rangeQuerySchema,
  rescheduleSchema,
  updateCalendarEventSchema,
};
