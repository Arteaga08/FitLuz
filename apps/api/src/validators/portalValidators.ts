import Joi from 'joi';
import { PORTAL_PIN_PATTERN } from '../config/portal';
import { PLAN_MAX_WEEKS } from '../config/plans';

const PIN_MESSAGE = 'Escribe tu PIN de 6 números.';

const portalPinSchema = Joi.object({
  pin: Joi.string()
    .pattern(PORTAL_PIN_PATTERN)
    .required()
    .messages({ 'any.required': PIN_MESSAGE, 'string.base': PIN_MESSAGE, 'string.empty': PIN_MESSAGE, 'string.pattern.base': PIN_MESSAGE }),
});

const portalWeekSchema = Joi.object({
  week: Joi.number()
    .integer()
    .min(1)
    .max(PLAN_MAX_WEEKS)
    .messages({ '*': 'Esa semana no es válida.' }),
});

export { portalPinSchema, portalWeekSchema };
