import type { MeasurementValues } from '@app/shared';
import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { toMeasurementDto } from '../../src/services/measurementMapper';

describe('toMeasurementDto', () => {
  it('merges the document and the decrypted values, with the date as a calendar day', () => {
    const values: MeasurementValues = { weightKg: 70, bmi: 24.2, heightCmSnapshot: 170, custom: [], notes: 'ok' };
    const doc = {
      _id: new Types.ObjectId(),
      patientId: new Types.ObjectId(),
      date: new Date('2026-11-20T00:00:00.000Z'),
      createdAt: new Date('2026-11-21T15:30:00.000Z'),
      updatedAt: new Date('2026-11-22T10:00:00.000Z'),
    };
    expect(toMeasurementDto(doc, values)).toEqual({
      ...values,
      id: doc._id.toString(),
      patientId: doc.patientId.toString(),
      date: '2026-11-20',
      createdAt: '2026-11-21T15:30:00.000Z',
      updatedAt: '2026-11-22T10:00:00.000Z',
    });
  });
});
