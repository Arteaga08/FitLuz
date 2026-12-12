import { describe, expect, it } from 'vitest';
import { settingsPatchSchema } from '../../src/validators/settingsValidators';

const check = (input: unknown) => settingsPatchSchema.validate(input, { stripUnknown: true });
const GREETING_MESSAGE = 'El mensaje tiene que empezar con "Hola {nombre},". Escribe lo demás después.';

describe('settings theme', () => {
  it.each(['ultravioleta', 'carmin', 'tiza'])('accepts %j', (theme) => {
    expect(check({ theme }).error).toBeUndefined();
  });

  it.each(['neon', 'pulso', '', 'Carmín', 3])('rejects %j in plain Spanish', (theme) => {
    expect(check({ theme }).error?.message).toBe('Elige uno de los temas de la lista.');
  });
});

describe('settings waMessageTemplate', () => {
  it.each([
    '',
    '   ',
    'Hola {nombre},',
    'Hola {nombre}, te espero el {fecha} a las {hora}',
    '  Hola {nombre}, te espero en {consultorio}',
  ])('accepts %j', (waMessageTemplate) => {
    expect(check({ waMessageTemplate }).error).toBeUndefined();
  });

  it.each(['{nombre}, hola', 'Hola, {nombre}', 'hola {nombre},', 'Hola {nombre} sin coma', 'Te recuerdo tu cita', 'Hola Ana, tu cita'])(
    'rejects %j in plain Spanish',
    (waMessageTemplate) => {
      expect(check({ waMessageTemplate }).error?.message).toBe(GREETING_MESSAGE);
    },
  );

  it('does not ask for the template when the patch changes something else', () => {
    expect(check({ clinicName: 'Consultorio Luz' }).error).toBeUndefined();
  });

  it('keeps the 500 character limit', () => {
    const long = `Hola {nombre}, ${'a'.repeat(500)}`;
    expect(check({ waMessageTemplate: long }).error?.message).toBe('El mensaje es demasiado largo (máximo 500 caracteres).');
  });
});
