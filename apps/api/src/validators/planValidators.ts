import Joi from 'joi';
import { PLAN_TITLE_MAX } from '../config/plans';
import { parseCalendarDay } from '../utils/calendarDay';
import { dietSchema, routineSchema, text } from './planShapeValidators';

const HEX_ID_PATTERN = /^[a-f0-9]{24}$/i;
const BAD_DATE = 'Escribe una fecha válida.';

// A calendar day written as YYYY-MM-DD that exists (2026-02-30 does not).
const dayField = Joi.string()
  .custom((value: string, helpers) => (parseCalendarDay(value) ? value : helpers.error('day.invalid')))
  .messages({ '*': BAD_DATE });

const title = text(PLAN_TITLE_MAX, 'el título del plan', { required: true });
const templateId = Joi.string().pattern(HEX_ID_PATTERN).messages({ '*': 'Elige una plantilla válida.' });

const createPlanSchema = Joi.object({
  title,
  startDate: dayField.required().messages({ 'any.required': 'Escribe la fecha de inicio.' }),
  endDate: dayField.required().messages({ 'any.required': 'Escribe la fecha de fin.' }),
  routineTemplateId: templateId,
  dietTemplateId: templateId,
});

const updatePlanSchema = Joi.object({
  title: title.optional(),
  startDate: dayField,
  endDate: dayField,
  routine: routineSchema,
  diet: dietSchema,
})
  .min(1)
  .messages({ 'object.min': 'No hay cambios que guardar.' });

const duplicatePlanSchema = Joi.object({
  startDate: dayField.required().messages({ 'any.required': 'Escribe la fecha de inicio.' }),
  endDate: dayField.required().messages({ 'any.required': 'Escribe la fecha de fin.' }),
  title: title.optional(),
});

const applyTemplateSchema = Joi.object({
  kind: Joi.string()
    .valid('routine', 'diet')
    .required()
    .messages({ '*': 'Elige si es una plantilla de rutina o de dieta.' }),
  templateId: templateId.required().messages({ 'any.required': 'Elige una plantilla.' }),
});

export { applyTemplateSchema, createPlanSchema, duplicatePlanSchema, updatePlanSchema };
