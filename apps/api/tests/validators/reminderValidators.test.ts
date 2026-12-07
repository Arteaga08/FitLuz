import { describe, expect, it } from 'vitest';
import { settingsPatchSchema } from '../../src/validators/settingsValidators';
import { telegramUpdateSchema } from '../../src/validators/telegramValidators';

const check = (schema: typeof settingsPatchSchema, input: unknown) => schema.validate(input, { stripUnknown: true });

describe('settings reminder fields', () => {
  it.each([{ dailyDigestHour: 0 }, { dailyDigestHour: 23 }, { appointmentLeadMinutes: 5 }, { appointmentLeadMinutes: 120 }])(
    'accepts %o',
    (input) => {
      expect(check(settingsPatchSchema, input).error).toBeUndefined();
    },
  );

  it.each([-1, 24, 7.5, 'siete'])('rejects the digest hour %s in plain Spanish', (dailyDigestHour) => {
    expect(check(settingsPatchSchema, { dailyDigestHour }).error?.message).toBe('La hora debe ser un número entre 0 y 23.');
  });

  it.each([4, 121, 30.5, 'media'])('rejects %s minutes of notice in plain Spanish', (appointmentLeadMinutes) => {
    expect(check(settingsPatchSchema, { appointmentLeadMinutes }).error?.message).toBe(
      'El aviso debe ser de 5 a 120 minutos antes.',
    );
  });
});

describe('telegramUpdateSchema', () => {
  it('keeps only the chat and the text', () => {
    const { value, error } = check(telegramUpdateSchema, {
      update_id: 1,
      message: { message_id: 2, from: { first_name: 'Ana' }, chat: { id: 5, type: 'private', title: 'x' }, text: 'hola' },
    });
    expect(error).toBeUndefined();
    expect(value).toEqual({ message: { chat: { id: 5, type: 'private' }, text: 'hola' } });
  });

  it.each([{ message: 'x' }, { message: { text: 5 } }, { message: { chat: { id: {} } } }])('flags the shape %o', (update) => {
    expect(check(telegramUpdateSchema, update).error).toBeDefined();
  });
});
