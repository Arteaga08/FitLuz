import type Joi from 'joi';

// A "<" that opens a tag, closing tag, comment or processing instruction. "<120" or "5 < 7" do not match.
const MARKUP_PATTERN = /<\s*[a-z!/?]/i;

// For free-text fields listed in PLAIN_TEXT_KEYS (sanitizeInput): they are stored as typed, so markup is rejected here.
const noMarkup = (schema: Joi.StringSchema): Joi.StringSchema =>
  schema
    .custom((value: string, helpers) => (MARKUP_PATTERN.test(value) ? helpers.error('string.markup') : value))
    .messages({ 'string.markup': 'No uses etiquetas ni código HTML en este campo.' });

export { noMarkup };
