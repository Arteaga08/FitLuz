import Joi from 'joi';
import { describe, expect, it } from 'vitest';
import { noMarkup } from '../../src/validators/plainText';

const schema = noMarkup(Joi.string().allow(''));

describe('noMarkup', () => {
  it.each(['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '</p>', '<!-- x -->', '< b>', '<?php'])(
    'rejects markup: %s',
    (value) => {
      const { error } = schema.validate(value);
      expect(error?.message).toBe('No uses etiquetas ni código HTML en este campo.');
    },
  );

  it.each(['TA <120/80', 'dolor 5 < 7', 'Ibuprofeno & paracetamol', 'a<3', '', 'Alergia a la penicilina'])(
    'allows plain text: %s',
    (value) => {
      expect(schema.validate(value).error).toBeUndefined();
    },
  );
});
