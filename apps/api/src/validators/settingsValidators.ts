import Joi from 'joi';
import { THEMES } from '../config/theme';
import { HEX_COLOR_PATTERN } from '../config/patients';
import { DIGEST_HOUR_RANGE, LEAD_MINUTES_RANGE, WA_TEMPLATE_GREETING } from '../config/reminders';

const text = (max: number, label: string) =>
  Joi.string()
    .trim()
    .max(max)
    .allow('')
    .messages({ 'string.max': `${label} es demasiado largo (máximo ${max} caracteres).`, 'string.base': `Revisa ${label}.` });

const integerIn = ({ min, max }: { min: number; max: number }, message: string) =>
  Joi.number()
    .integer()
    .min(min)
    .max(max)
    .messages({ 'number.base': message, 'number.integer': message, 'number.min': message, 'number.max': message });

const THEME_MESSAGE = 'Elige uno de los temas de la lista.';

// logo is read-only until B4: stripUnknown drops it if someone sends it.
const settingsPatchSchema = Joi.object({
  practitionerName: text(120, 'El nombre'),
  clinicName: text(120, 'El nombre del consultorio'),
  primaryColor: Joi.string()
    .pattern(HEX_COLOR_PATTERN)
    .allow(null)
    .messages({ 'string.pattern.base': 'El color debe verse así: #1A2B3C.' }),
  theme: Joi.string()
    .valid(...THEMES)
    .messages({ 'any.only': THEME_MESSAGE, 'string.base': THEME_MESSAGE, 'string.empty': THEME_MESSAGE }),
  defaultFeeCents: Joi.number()
    .integer()
    .min(0)
    .max(100_000_000)
    .messages({ 'number.base': 'Escribe la cuota en pesos.', 'number.integer': 'La cuota no puede tener fracciones de centavo.' }),
  // Empty means "use the default message"; anything else keeps the fixed greeting. The value is already trimmed.
  waMessageTemplate: text(500, 'El mensaje')
    .custom((value: string, helpers) =>
      value === '' || value.startsWith(WA_TEMPLATE_GREETING) ? value : helpers.error('string.greeting', { greeting: WA_TEMPLATE_GREETING }),
    )
    .messages({ 'string.greeting': 'El mensaje tiene que empezar con "{#greeting}". Escribe lo demás después.' }),
  dailyDigestHour: integerIn(DIGEST_HOUR_RANGE, 'La hora debe ser un número entre 0 y 23.'),
  appointmentLeadMinutes: integerIn(LEAD_MINUTES_RANGE, 'El aviso debe ser de 5 a 120 minutos antes.'),
})
  .min(1)
  .messages({ 'object.min': 'No hay cambios que guardar.' });

export { settingsPatchSchema };
