import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { createClinicalCodec } from '../../src/services/clinicalCodec';
import { createFieldCipher } from '../../src/utils/fieldCipher';

const SECRET = 'e'.repeat(48);
const cipher = createFieldCipher(SECRET, 'clinical');
const buildCodec = () => {
  const logger = { error: vi.fn() };
  return { codec: createClinicalCodec({ cipher, logger }), logger };
};
const id = () => new Types.ObjectId().toString();

describe('clinicalCodec', () => {
  it('round-trips every clinical field', () => {
    const { codec } = buildCodec();
    const patientId = id();
    const { set } = codec.encryptFields(patientId, {
      injuries: 'Rodilla derecha',
      allergies: 'Nueces',
      conditions: 'Hipotiroidismo',
      notes: 'Prefiere cenar temprano',
    });
    expect(Object.values(set).every((value) => value.startsWith('v1:'))).toBe(true);
    expect(codec.decryptFields(patientId, set)).toEqual({
      injuries: 'Rodilla derecha',
      allergies: 'Nueces',
      conditions: 'Hipotiroidismo',
      notes: 'Prefiere cenar temprano',
    });
  });

  it('never leaves plain text inside the payload', () => {
    const { codec } = buildCodec();
    const { set } = codec.encryptFields(id(), { allergies: 'Nueces' });
    expect(set.allergies).not.toContain('Nueces');
  });

  it('skips fields that were not sent, and unsets empty or null ones', () => {
    const { codec } = buildCodec();
    const result = codec.encryptFields(id(), { injuries: '   ', allergies: null, notes: 'Hola' });
    expect(Object.keys(result.set)).toEqual(['notes']);
    expect(result.unset.sort()).toEqual(['allergies', 'injuries']);
  });

  it('returns empty strings for fields that were never stored', () => {
    const { codec } = buildCodec();
    expect(codec.decryptFields(id(), {})).toEqual({ injuries: '', allergies: '', conditions: '', notes: '' });
  });

  it('fails when a payload is moved to another patient', () => {
    const { codec, logger } = buildCodec();
    const { set } = codec.encryptFields(id(), { notes: 'secreto' });
    expect(() => codec.decryptFields(id(), set)).toThrow();
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('fails when a payload is moved to another field of the same patient', () => {
    const { codec } = buildCodec();
    const patientId = id();
    const { set } = codec.encryptFields(patientId, { notes: 'secreto' });
    expect(() => codec.decryptFields(patientId, { allergies: set.notes })).toThrow();
  });

  it('fails with a generic, non-operational error that never carries clinical data in the log', () => {
    const { codec, logger } = buildCodec();
    const patientId = id();
    const { set } = codec.encryptFields(patientId, { notes: 'secreto' });
    const tampered = { notes: `${set.notes?.slice(0, -2)}00` };
    let thrown: unknown;
    try {
      codec.decryptFields(patientId, tampered);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toMatchObject({ statusCode: 500, isOperational: false });
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('secreto');
    expect(logger.error.mock.calls[0]?.[0]).toEqual({ patientId, field: 'notes' });
  });

  it('cannot read a payload encrypted with another purpose key', () => {
    const { codec } = buildCodec();
    const patientId = id();
    const foreign = createFieldCipher(SECRET, 'totp').encrypt('x', `patient:${patientId}:notes`);
    expect(() => codec.decryptFields(patientId, { notes: foreign })).toThrow();
  });
});
