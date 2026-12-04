import { describe, expect, it } from 'vitest';
import {
  createPatientSchema,
  listPatientsQuerySchema,
  statusSchema,
  updatePatientSchema,
} from '../../src/validators/patientValidators';
import { settingsPatchSchema } from '../../src/validators/settingsValidators';
import { createTagSchema } from '../../src/validators/tagValidators';
import { acceptConsentSchema, publishNoticeSchema } from '../../src/validators/consentValidators';

const validate = (schema: { validate: (value: unknown, options: object) => { value: any; error?: Error } }, value: unknown) =>
  schema.validate(value, { abortEarly: false, stripUnknown: true, convert: true });

const base = {
  firstName: ' María ',
  lastName: 'Pérez',
  phone: '+52 55 1234-5678',
  birthDate: '1990-05-14',
  sex: 'female',
  heightCm: '165',
};

describe('createPatientSchema', () => {
  it('normalizes a valid patient (trim, E.164, date, numbers)', () => {
    const { value, error } = validate(createPatientSchema, base);
    expect(error).toBeUndefined();
    expect(value).toMatchObject({ firstName: 'María', phone: '+525512345678', heightCm: 165 });
    expect(value.birthDate).toBeInstanceOf(Date);
  });

  it('requires the basics, with plain Spanish messages', () => {
    const { error } = validate(createPatientSchema, {});
    expect(error?.message).toContain('Escribe el nombre.');
    expect(error?.message).toContain('Escribe el teléfono');
  });

  it('rejects a phone without country code and a future birth date', () => {
    expect(validate(createPatientSchema, { ...base, phone: '5512345678' }).error?.message).toContain('con lada');
    expect(validate(createPatientSchema, { ...base, birthDate: '2999-01-01' }).error).toBeDefined();
  });

  it('allows a blank email but rejects a malformed one', () => {
    expect(validate(createPatientSchema, { ...base, email: '' }).error).toBeUndefined();
    expect(validate(createPatientSchema, { ...base, email: 'nope' }).error?.message).toBe('Ese correo no parece válido.');
  });

  it('enforces the clinical limits and strips unknown keys', () => {
    expect(validate(createPatientSchema, { ...base, notes: 'x'.repeat(2001) }).error).toBeDefined();
    expect(validate(createPatientSchema, { ...base, allergies: 'x'.repeat(801) }).error).toBeDefined();
    const { value } = validate(createPatientSchema, { ...base, status: 'inactive', consent: { noticeVersion: 9 }, searchName: 'x' });
    expect(value).not.toHaveProperty('status');
    expect(value).not.toHaveProperty('consent');
    expect(value).not.toHaveProperty('searchName');
  });

  it.each(['injuries', 'allergies', 'conditions', 'notes'])('rejects HTML markup in the clinical field %s', (field) => {
    const { error } = validate(createPatientSchema, { ...base, [field]: '<script>alert(1)</script>' });
    expect(error?.message).toBe('No uses etiquetas ni código HTML en este campo.');
  });

  it('keeps clinical text with "<" as typed', () => {
    const { value, error } = validate(createPatientSchema, { ...base, notes: 'TA <120/80', injuries: 'dolor 5 < 7' });
    expect(error).toBeUndefined();
    expect(value).toMatchObject({ notes: 'TA <120/80', injuries: 'dolor 5 < 7' });
  });

  it('limits and validates tag ids', () => {
    expect(validate(createPatientSchema, { ...base, tagIds: ['nope'] }).error).toBeDefined();
    expect(validate(createPatientSchema, { ...base, tagIds: Array(21).fill('64b7f0c2a1b2c3d4e5f60718') }).error).toBeDefined();
  });
});

describe('updatePatientSchema', () => {
  it('accepts a partial change and rejects an empty one', () => {
    expect(validate(updatePatientSchema, { goal: 'Ganar masa' }).error).toBeUndefined();
    expect(validate(updatePatientSchema, {}).error).toBeDefined();
  });
});

describe('statusSchema and list query', () => {
  it('accepts only active or inactive', () => {
    expect(validate(statusSchema, { status: 'inactive' }).error).toBeUndefined();
    expect(validate(statusSchema, { status: 'archived' }).error).toBeDefined();
  });

  it('keeps page and limit as strings (parseListQuery reads strings) and validates the filters', () => {
    const { value, error } = validate(listPatientsQuerySchema, { page: '2', limit: '10', sort: '-lastName', status: 'active' });
    expect(error).toBeUndefined();
    expect(value).toEqual({ page: '2', limit: '10', sort: '-lastName', status: 'active' });
    expect(validate(listPatientsQuerySchema, { sort: 'password' }).error).toBeDefined();
    expect(validate(listPatientsQuerySchema, { tagId: 'nope' }).error).toBeDefined();
    expect(validate(listPatientsQuerySchema, { page: '0x' }).error).toBeDefined();
  });
});

describe('settings, tag, notice and consent schemas', () => {
  it('validates settings and drops the read-only logo', () => {
    const { value, error } = validate(settingsPatchSchema, { clinicName: 'Luz', primaryColor: '#112233', logo: 'http://x' });
    expect(error).toBeUndefined();
    expect(value).not.toHaveProperty('logo');
    expect(validate(settingsPatchSchema, { primaryColor: 'blue' }).error).toBeDefined();
    expect(validate(settingsPatchSchema, { defaultFeeCents: 10.5 }).error).toBeDefined();
    expect(validate(settingsPatchSchema, { primaryColor: null }).error).toBeUndefined();
    expect(validate(settingsPatchSchema, {}).error).toBeDefined();
  });

  it('requires a tag name', () => {
    expect(validate(createTagSchema, {}).error?.message).toBe('Escribe el nombre de la etiqueta.');
    expect(validate(createTagSchema, { name: ' Embarazo ' }).value.name).toBe('Embarazo');
  });

  it('requires a notice of reasonable length and a numeric version', () => {
    expect(validate(publishNoticeSchema, { text: 'corto' }).error).toBeDefined();
    expect(validate(publishNoticeSchema, { text: 'a'.repeat(60) }).error).toBeUndefined();
    expect(validate(publishNoticeSchema, { text: `${'a'.repeat(60)}<script>x</script>` }).error?.message).toBe(
      'No uses etiquetas ni código HTML en este campo.',
    );
    expect(validate(publishNoticeSchema, { text: `${'a'.repeat(60)} edad <18 años` }).error).toBeUndefined();
    expect(validate(acceptConsentSchema, { noticeVersion: '2' }).value.noticeVersion).toBe(2);
    expect(validate(acceptConsentSchema, {}).error).toBeDefined();
  });
});
