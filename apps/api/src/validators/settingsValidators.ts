import Joi from 'joi';
import { HEX_COLOR_PATTERN } from '../config/patients';

const text = (max: number, label: string) =>
  Joi.string()
    .trim()
    .max(max)
    .allow('')
    .messages({ 'string.max': `${label} es demasiado largo (máximo ${max} caracteres).`, 'string.base': `Revisa ${label}.` });

// logo is read-only until B4: stripUnknown drops it if someone sends it.
const settingsPatchSchema = Joi.object({
  practitionerName: text(120, 'El nombre'),
  clinicName: text(120, 'El nombre del consultorio'),
  primaryColor: Joi.string()
    .pattern(HEX_COLOR_PATTERN)
    .allow(null)
    .messages({ 'string.pattern.base': 'El color debe verse así: #1A2B3C.' }),
  defaultFeeCents: Joi.number()
    .integer()
    .min(0)
    .max(100_000_000)
    .messages({ 'number.base': 'Escribe la cuota en pesos.', 'number.integer': 'La cuota no puede tener fracciones de centavo.' }),
  waMessageTemplate: text(500, 'El mensaje'),
})
  .min(1)
  .messages({ 'object.min': 'No hay cambios que guardar.' });

export { settingsPatchSchema };
