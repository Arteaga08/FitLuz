import Joi from 'joi';
import { PRIVACY_NOTICE_MAX_LENGTH, PRIVACY_NOTICE_MIN_LENGTH } from '../config/patients';
import { noMarkup } from './plainText';

const publishNoticeSchema = Joi.object({
  text: noMarkup(Joi.string().trim().min(PRIVACY_NOTICE_MIN_LENGTH).max(PRIVACY_NOTICE_MAX_LENGTH).required())
    .messages({
      'any.required': 'Escribe el texto del aviso de privacidad.',
      'string.empty': 'Escribe el texto del aviso de privacidad.',
      'string.min': 'El aviso de privacidad es demasiado corto. Pega el texto completo.',
      'string.max': 'El aviso de privacidad es demasiado largo.',
    }),
});

const acceptConsentSchema = Joi.object({
  noticeVersion: Joi.number()
    .integer()
    .min(1)
    .required()
    .messages({ 'any.required': 'Recarga la página e intenta de nuevo.', 'number.base': 'Recarga la página e intenta de nuevo.' }),
});

export { acceptConsentSchema, publishNoticeSchema };
