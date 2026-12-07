import { describe, expect, it } from 'vitest';
import { buildWhatsappLink, renderTemplate } from '../../src/utils/whatsappLink';

const base = {
  phone: '+52 55 1234 5678',
  template: '',
  patientFirstName: 'Ana',
  startAt: new Date('2026-12-04T16:00:00.000Z'),
  clinicName: 'Consultorio Luz',
};
const textOf = (url: string) => new URL(url).searchParams.get('text');

describe('buildWhatsappLink', () => {
  it('uses only the digits of the phone', () => {
    expect(buildWhatsappLink(base).startsWith('https://wa.me/525512345678?text=')).toBe(true);
  });

  it('writes the default message in the app time zone', () => {
    expect(textOf(buildWhatsappLink(base))).toBe(
      'Hola Ana, te recuerdo tu cita del viernes 4 de diciembre a las 10:00 en Consultorio Luz.',
    );
  });

  it('leaves the clinic out of the default message when there is none', () => {
    expect(textOf(buildWhatsappLink({ ...base, clinicName: '', template: '   ' }))).toBe(
      'Hola Ana, te recuerdo tu cita del viernes 4 de diciembre a las 10:00.',
    );
  });

  it('encodes accents, line breaks, & and #', () => {
    const template = 'Nutrición & más #1\n{nombre}';
    const url = buildWhatsappLink({ ...base, template });
    expect(url).toContain(encodeURIComponent('Nutrición & más #1\nAna'));
    expect(textOf(url)).toBe('Nutrición & más #1\nAna');
  });

  it('uses the local day near midnight UTC', () => {
    const url = buildWhatsappLink({ ...base, startAt: new Date('2026-12-05T02:30:00.000Z'), template: '{fecha} {hora}' });
    expect(textOf(url)).toBe('viernes 4 de diciembre 20:30');
  });
});

describe('renderTemplate', () => {
  it('replaces every known marker and leaves unknown ones as they are', () => {
    const values = { nombre: 'Ana', fecha: 'F', hora: 'H', consultorio: 'C' };
    expect(renderTemplate('{nombre} {nombre} {fecha} {hora} {consultorio} {peso}', values)).toBe('Ana Ana F H C {peso}');
  });
});
