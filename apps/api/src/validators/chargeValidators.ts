import Joi from 'joi';
import { calendarDayField } from './calendarDayFields';

const BAD_FILTERS = 'Revisa los filtros de la búsqueda.';

// page and limit stay strings on purpose: parseListQuery only reads strings.
const listChargesQuerySchema = Joi.object({
  status: Joi.string().valid('pending', 'paid').messages({ '*': 'Revisa el filtro de estado del cobro.' }),
  patientId: Joi.string().pattern(/^[a-f0-9]{24}$/i).messages({ '*': BAD_FILTERS }),
  from: calendarDayField,
  to: calendarDayField,
  page: Joi.string().pattern(/^\d{1,6}$/).messages({ '*': BAD_FILTERS }),
  limit: Joi.string().pattern(/^\d{1,3}$/).messages({ '*': BAD_FILTERS }),
  sort: Joi.string().valid('startAt', '-startAt').messages({ '*': BAD_FILTERS }),
})
  .custom((value: { from?: string; to?: string }, helpers) =>
    value.from !== undefined && value.to !== undefined && value.from > value.to
      ? helpers.message({ custom: 'La fecha de inicio no puede ser posterior a la de fin.' })
      : value,
  );

export { listChargesQuerySchema };
