import { describe, expect, it } from 'vitest';
import { bodyOfTemplate, templateOfBody, templateTooLong } from './waTemplate';

describe('bodyOfTemplate', () => {
  it('is empty while the default message is used', () => {
    expect(bodyOfTemplate('')).toBe('');
  });

  it('drops the fixed greeting, which is shown apart', () => {
    expect(bodyOfTemplate('Hola {nombre}, te recuerdo tu cita del {fecha} a las {hora}.')).toBe(
      'te recuerdo tu cita del {fecha} a las {hora}.',
    );
    expect(bodyOfTemplate('Hola {nombre},')).toBe('');
  });
});

describe('templateOfBody', () => {
  it('puts the greeting back in front', () => {
    expect(templateOfBody('  te espero el {fecha}  ')).toBe('Hola {nombre}, te espero el {fecha}');
  });

  it('sends nothing for an empty body, so the default message is used', () => {
    expect(templateOfBody('   ')).toBe('');
  });
});

describe('templateTooLong', () => {
  it('counts the greeting too, since the API limit is for the whole message', () => {
    expect(templateTooLong('a'.repeat(500 - 'Hola {nombre}, '.length))).toBe(false);
    expect(templateTooLong('a'.repeat(500 - 'Hola {nombre}, '.length + 1))).toBe(true);
  });
});
