import type { MeasurementValues } from '@app/shared';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { createMeasurementCodec } from '../../src/services/measurementCodec';
import { AppError } from '../../src/utils/AppError';
import { createFieldCipher } from '../../src/utils/fieldCipher';

const cipher = createFieldCipher('fixture-key-0123456789-abcdefghij-0123456789-xyz', 'clinical');
const build = () => {
  const logger = { error: vi.fn() };
  return { codec: createMeasurementCodec({ cipher, logger }), logger };
};
const id = () => new Types.ObjectId().toString();

const values = (overrides: Partial<MeasurementValues> = {}): MeasurementValues => ({
  weightKg: 70.5,
  bmi: 24.4,
  heightCmSnapshot: 170,
  waistCm: 80,
  custom: [{ definitionId: new Types.ObjectId().toString(), value: 5.5 }],
  notes: 'Se sintió con mucha hambre esta semana',
  ...overrides,
});

describe('measurementCodec', () => {
  it('round-trips the values', () => {
    const { codec } = build();
    const measurementId = id();
    const input = values();
    expect(codec.decrypt(measurementId, codec.encrypt(measurementId, input))).toEqual(input);
  });

  it('stores a v1 ciphertext with no value or note in the clear', () => {
    const { codec } = build();
    const payload = codec.encrypt(id(), values());
    expect(payload.startsWith('v1:')).toBe(true);
    expect(payload).not.toContain('70.5');
    expect(payload).not.toContain('hambre');
    expect(payload).not.toContain('weightKg');
  });

  it('rejects a payload copied to another measurement with a generic 500 and a log with only the id', () => {
    const { codec, logger } = build();
    const payload = codec.encrypt(id(), values());
    const otherId = id();
    let thrown: unknown;
    try {
      codec.decrypt(otherId, payload);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(AppError);
    expect(thrown).toMatchObject({ statusCode: 500, isOperational: false });
    expect(logger.error).toHaveBeenCalledWith({ measurementId: otherId }, expect.any(String));
  });

  it('rejects a payload that decrypts to the wrong shape', () => {
    const { codec } = build();
    const measurementId = id();
    const aad = `measurement:${measurementId}:data`;
    const cases = [
      '[]',
      'null',
      '{"weightKg":"70"}',
      '{"weightKg":70,"bmi":24,"heightCmSnapshot":170,"custom":"x","notes":""}',
      '{"weightKg":70,"bmi":24,"heightCmSnapshot":170,"custom":[{"definitionId":1,"value":2}],"notes":""}',
      '{"weightKg":70,"bmi":24,"heightCmSnapshot":170,"waistCm":"80","custom":[],"notes":""}',
      '{"weightKg":70,"bmi":24,"heightCmSnapshot":170,"abdomenCm":"90","custom":[],"notes":""}',
      'not json',
    ];
    for (const json of cases) {
      expect(() => codec.decrypt(measurementId, cipher.encrypt(json, aad))).toThrow(AppError);
    }
  });

  it('reads a record saved before abdomen existed, and one that has it', () => {
    const { codec } = build();
    const measurementId = id();
    const aad = `measurement:${measurementId}:data`;
    const old = '{"weightKg":70,"bmi":24,"heightCmSnapshot":170,"waistCm":80,"hipCm":95,"custom":[],"notes":""}';
    expect(codec.decrypt(measurementId, cipher.encrypt(old, aad)).abdomenCm).toBeUndefined();
    const withAbdomen = values({ abdomenCm: 88.5 });
    expect(codec.decrypt(measurementId, codec.encrypt(measurementId, withAbdomen)).abdomenCm).toBe(88.5);
  });

  it('accepts a minimal payload without optional values', () => {
    const { codec } = build();
    const measurementId = id();
    const minimal = { weightKg: 60, bmi: 22, heightCmSnapshot: 165, custom: [], notes: '' };
    expect(codec.decrypt(measurementId, codec.encrypt(measurementId, minimal))).toEqual(minimal);
  });
});
