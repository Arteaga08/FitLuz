import type { PortalAccessDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { ageFrom } from './age';
import { libraryAccessView } from './libraryAccess';
import { emptyPatientForm, toPatientInput, validatePatientForm } from './patientForm';
import { whatsappUrl } from './whatsapp';

const today = '2026-12-09';

describe('age', () => {
  it('counts a birthday only once it has passed', () => {
    expect(ageFrom('1994-03-14', today)).toBe(32);
    expect(ageFrom('1994-12-10', today)).toBe(31);
    expect(ageFrom('1994-12-09', today)).toBe(32);
  });
});

describe('whatsapp links', () => {
  it('keeps only the digits of the phone', () => {
    expect(whatsappUrl('+52 55 1234-5678')).toBe('https://wa.me/525512345678');
  });

  it('encodes the text to send', () => {
    expect(whatsappUrl('+525512345678', 'Hola, entra aquí: https://x.mx/a?b=1')).toBe(
      'https://wa.me/525512345678?text=Hola%2C%20entra%20aqu%C3%AD%3A%20https%3A%2F%2Fx.mx%2Fa%3Fb%3D1',
    );
  });
});

const valid = {
  ...emptyPatientForm(),
  firstName: ' Ana ',
  lastName: 'López',
  phone: '+52 55 1234 5678',
  birthDate: '1994-03-14',
  sex: 'female' as const,
  heightCm: '164',
};

describe('patient form', () => {
  it('starts with the country code written', () => {
    expect(emptyPatientForm().phone).toBe('+52 ');
  });

  it('accepts the minimum a patient needs', () => {
    expect(validatePatientForm(valid, today)).toEqual({});
  });

  it('says what is missing next to each field', () => {
    expect(validatePatientForm(emptyPatientForm(), today)).toEqual({
      firstName: 'Escribe el nombre.',
      lastName: 'Escribe los apellidos.',
      phone: 'Escribe el teléfono con lada, por ejemplo +52 55 1234 5678.',
      birthDate: 'Elige la fecha de nacimiento.',
      sex: 'Elige una opción.',
      heightCm: 'Escribe la estatura en centímetros.',
    });
  });

  it('repeats the limits of the API', () => {
    const errors = validatePatientForm(
      { ...valid, email: 'ana@', heightCm: '20', birthDate: '2027-01-01', notes: 'a'.repeat(2001), allergies: '<b>x</b>' },
      today,
    );
    expect(Object.keys(errors).sort()).toEqual(['allergies', 'birthDate', 'email', 'heightCm', 'notes']);
  });

  it('allows comparisons that cannot open a tag', () => {
    expect(validatePatientForm({ ...valid, notes: 'Peso < 70 y RPE >8' }, today)).toEqual({});
  });

  it('builds the body the API expects', () => {
    expect(toPatientInput(valid)).toEqual({
      firstName: 'Ana',
      lastName: 'López',
      phone: '+525512345678',
      email: '',
      birthDate: '1994-03-14',
      sex: 'female',
      heightCm: 164,
      goal: '',
      tagIds: [],
      injuries: '',
      allergies: '',
      conditions: '',
      notes: '',
    });
  });
});

const access = (changes: Partial<PortalAccessDto>): PortalAccessDto => ({
  status: 'none',
  endReason: null,
  isExpired: false,
  invitationExpiresAt: null,
  accessExpiresAt: null,
  lastLoginAt: null,
  ...changes,
});

describe('library access', () => {
  it.each([
    ['none', 'Sin acceso', 'invite'],
    ['invited', 'Invitación enviada', 'revoke'],
    ['active', 'Acceso activo', 'revoke'],
    ['locked', 'Acceso bloqueado', 'revoke'],
    ['revoked', 'Acceso revocado', 'invite'],
    ['ended', 'Acceso terminado', 'invite'],
  ] as const)('%s says "%s" and offers to %s', (status, label, action) => {
    expect(libraryAccessView(access({ status }))).toMatchObject({ label, action });
  });

  it('offers a new invitation once an open access has expired', () => {
    expect(libraryAccessView(access({ status: 'active', isExpired: true }))).toMatchObject({
      label: 'Acceso vencido',
      action: 'invite',
    });
  });

  it('explains why an access ended', () => {
    expect(libraryAccessView(access({ status: 'ended', endReason: 'consent' })).detail).toBe(
      'Hay un aviso de privacidad nuevo que falta aceptar.',
    );
  });

  it('says until when an access lasts', () => {
    expect(libraryAccessView(access({ status: 'active', accessExpiresAt: '2026-12-29T23:59:00-06:00' })).detail).toBe(
      'Vence el 29 de diciembre.',
    );
  });
});

describe('patient form against the API rules', () => {
  it('rejects an email with an empty part', () => {
    expect(validatePatientForm({ ...valid, email: 'a@b..com' }, today).email).toBeDefined();
    expect(validatePatientForm({ ...valid, email: 'ana.lopez@ejemplo.com.mx' }, today).email).toBeUndefined();
  });

  it('does not let names or goal look like HTML', () => {
    const found = validatePatientForm({ ...valid, firstName: '<b>Ana', lastName: '<i>', goal: '<peso>' }, today);
    expect(Object.keys(found).sort()).toEqual(['firstName', 'goal', 'lastName']);
  });
});
