import Joi from 'joi';
import { parseCalendarDay } from '../utils/calendarDay';

const BAD_DAY = 'Escribe una fecha válida.';

// A calendar day written as YYYY-MM-DD that exists (2026-02-30 does not). Future days are fine here.
const calendarDayField = Joi.string()
  .custom((value: string, helpers) => (parseCalendarDay(value) ? value : helpers.error('day.invalid')))
  .messages({ '*': BAD_DAY });

export { calendarDayField };
