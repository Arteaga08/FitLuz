import type { SettingsDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { changesOf, fieldsOf, problemsOf } from './settingsForm';

const settings: SettingsDto = {
  practitionerName: 'Laura',
  clinicName: 'Consultorio Luz',
  primaryColor: null,
  defaultFeeCents: 70000,
  waMessageTemplate: 'Hola {nombre}, te espero el {fecha}',
  dailyDigestHour: 7,
  appointmentLeadMinutes: 30,
  logo: null,
  theme: 'ultravioleta',
};

describe('fieldsOf', () => {
  it('shows pesos, and the message without its fixed greeting', () => {
    expect(fieldsOf(settings)).toEqual({
      practitionerName: 'Laura',
      clinicName: 'Consultorio Luz',
      fee: '700',
      waBody: 'te espero el {fecha}',
      color: null,
      theme: 'ultravioleta',
    });
    expect(fieldsOf({ ...settings, defaultFeeCents: 75050 }).fee).toBe('750.50');
  });

  it('leaves the fee empty, for the "0" hint, while there is none', () => {
    const none = { ...settings, defaultFeeCents: 0 };
    expect(fieldsOf(none).fee).toBe('');
    expect(problemsOf(fieldsOf(none))).toEqual({});
    expect(changesOf(none, fieldsOf(none))).toEqual({});
    expect(changesOf(settings, { ...fieldsOf(settings), fee: '' })).toEqual({ defaultFeeCents: 0 });
  });
});

describe('changesOf', () => {
  it('sends nothing when nothing changed', () => {
    expect(changesOf(settings, fieldsOf(settings))).toEqual({});
  });

  it('sends only what changed, with the fee in cents', () => {
    const fields = { ...fieldsOf(settings), fee: '850', clinicName: ' Luz Nutrición ' };
    expect(changesOf(settings, fields)).toEqual({ defaultFeeCents: 85000, clinicName: 'Luz Nutrición' });
  });

  it('puts the greeting back and clears the message when the body is emptied', () => {
    expect(changesOf(settings, { ...fieldsOf(settings), waBody: 'nos vemos' })).toEqual({
      waMessageTemplate: 'Hola {nombre}, nos vemos',
    });
    expect(changesOf(settings, { ...fieldsOf(settings), waBody: '  ' })).toEqual({ waMessageTemplate: '' });
  });

  it('can go back to the theme color', () => {
    const colored = { ...settings, primaryColor: '#175EE8' };
    expect(changesOf(colored, { ...fieldsOf(colored), color: null })).toEqual({ primaryColor: null });
    expect(changesOf(settings, { ...fieldsOf(settings), color: '#175EE8' })).toEqual({ primaryColor: '#175EE8' });
  });
});

describe('theme', () => {
  it('sends the theme only when she picks another one', () => {
    expect(changesOf(settings, { ...fieldsOf(settings), theme: 'tiza' })).toEqual({ theme: 'tiza' });
    expect(changesOf({ ...settings, theme: 'tiza' }, { ...fieldsOf(settings), theme: 'tiza' })).toEqual({});
  });
});

describe('problemsOf', () => {
  it('has none for a valid form', () => {
    expect(problemsOf(fieldsOf(settings))).toEqual({});
  });

  it('says what is wrong next to each field', () => {
    const problems = problemsOf({
      ...fieldsOf(settings),
      fee: 'mucho',
      practitionerName: 'a'.repeat(121),
      clinicName: 'b'.repeat(121),
      waBody: 'c'.repeat(500),
    });
    expect(Object.keys(problems).sort()).toEqual(['clinicName', 'fee', 'practitionerName', 'waBody']);
    expect(problems.fee).toBe('Escribe la cuota en pesos. Pon 0 si no cobras.');
  });
});
