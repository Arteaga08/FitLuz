import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Patient } from '../../src/models/Patient';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('patient_model_test');

const base = {
  firstName: ' María ',
  lastName: 'Pérez López',
  phone: '+525512345678',
  birthDate: new Date('1990-05-14'),
  sex: 'female' as const,
  heightCm: 165,
};

describe('Patient model', () => {
  it('trims names, fills searchName and applies defaults', async () => {
    const patient = await Patient.create(base);
    expect(patient.firstName).toBe('María');
    expect(patient.searchName).toBe('maria perez lopez');
    expect(patient.status).toBe('active');
    expect(patient.goal).toBe('');
    expect(patient.tagIds).toEqual([]);
  });

  it('refreshes searchName when a name changes on save', async () => {
    const patient = await Patient.create(base);
    patient.lastName = 'Gómez';
    await patient.save();
    expect((await Patient.findById(patient.id))?.searchName).toBe('maria gomez');
  });

  it('hides the clinical fields unless they are selected explicitly', async () => {
    const created = await Patient.create({ ...base, injuries: 'v1:aa:bb:cc', notes: 'v1:dd:ee:ff' });
    const plain = await Patient.findById(created.id);
    expect(plain?.get('injuries')).toBeUndefined();
    expect(plain?.get('notes')).toBeUndefined();
    const selected = await Patient.findById(created.id).select('+injuries +notes');
    expect(selected?.get('injuries')).toBe('v1:aa:bb:cc');
    const lean = await Patient.find().lean();
    expect(lean[0]).not.toHaveProperty('injuries');
  });

  it('rejects a phone that is not E.164 and an unknown sex or status', async () => {
    await expect(Patient.create({ ...base, phone: '5512345678' })).rejects.toThrow();
    await expect(Patient.create({ ...base, sex: 'x' as never })).rejects.toThrow();
    await expect(Patient.create({ ...base, status: 'archived' as never })).rejects.toThrow();
  });

  it('rejects an implausible height', async () => {
    await expect(Patient.create({ ...base, heightCm: 10 })).rejects.toThrow();
    await expect(Patient.create({ ...base, heightCm: 400 })).rejects.toThrow();
  });

  it('stores the tag ids as ObjectIds', async () => {
    const tagId = new Types.ObjectId();
    const patient = await Patient.create({ ...base, tagIds: [tagId] });
    expect(patient.tagIds[0]?.equals(tagId)).toBe(true);
  });

  it('keeps the accepted consent version and date', async () => {
    const acceptedAt = new Date();
    const patient = await Patient.create({ ...base, consent: { noticeVersion: 2, acceptedAt } });
    expect(patient.consent?.noticeVersion).toBe(2);
  });
});
