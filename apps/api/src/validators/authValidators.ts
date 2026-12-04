import Joi from 'joi';

// Shared with the admin scripts so the operator and the user get the same email rule.
const emailSchema = Joi.string()
  .trim()
  .lowercase()
  .max(254)
  .email({ tlds: { allow: false } })
  .required()
  .messages({
    'string.base': 'Escribe tu correo.',
    'string.empty': 'Escribe tu correo.',
    'any.required': 'Escribe tu correo.',
    'string.email': 'Ese correo no parece válido.',
    'string.max': 'Ese correo es demasiado largo.',
  });

// Credentials are never trimmed or altered: they must reach the service byte for byte.
const passwordField = Joi.string().max(128).required().messages({
  'string.base': 'Escribe tu contraseña.',
  'string.empty': 'Escribe tu contraseña.',
  'any.required': 'Escribe tu contraseña.',
  'string.max': 'Esa contraseña es demasiado larga.',
});

// Authenticator apps often show "123 456": spaces are dropped before checking for six digits.
const codeField = Joi.string()
  .replace(/\s+/g, '')
  .pattern(/^\d{6}$/)
  .required()
  .messages({
    'string.base': 'El código tiene 6 números.',
    'string.empty': 'Escribe el código de tu app.',
    'any.required': 'Escribe el código de tu app.',
    'string.pattern.base': 'El código tiene 6 números.',
  });

const loginSchema = Joi.object({ email: emailSchema, password: passwordField });
const codeSchema = Joi.object({ code: codeField });

export { codeSchema, emailSchema, loginSchema };
