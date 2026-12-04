import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Consent } from '../../src/models/Consent';
import { ConsentToken } from '../../src/models/ConsentToken';
import { PrivacyNotice } from '../../src/models/PrivacyNotice';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('consent_models_test');

const notice = { version: 1, text: 'Aviso '.repeat(20), hash: 'a'.repeat(64), publishedAt: new Date() };

describe('PrivacyNotice model', () => {
  it('has a unique version', async () => {
    await PrivacyNotice.create(notice);
    await expect(PrivacyNotice.create(notice)).rejects.toMatchObject({ code: 11000 });
  });

  it('is append-only', async () => {
    const created = await PrivacyNotice.create(notice);
    await expect(PrivacyNotice.updateOne({ _id: created._id }, { text: 'otro' })).rejects.toThrow(/append-only/);
    await expect(PrivacyNotice.deleteMany({})).rejects.toThrow(/append-only/);
    const loaded = await PrivacyNotice.findById(created.id);
    loaded!.text = 'otro';
    await expect(loaded!.save()).rejects.toThrow(/append-only/);
  });
});

describe('Consent model', () => {
  const consent = () => ({
    patientId: new Types.ObjectId(),
    noticeVersion: 1,
    noticeHash: 'a'.repeat(64),
    acceptedAt: new Date(),
    ip: '127.0.0.1',
    userAgent: 'vitest',
  });

  it('stores the evidence of an acceptance', async () => {
    const created = await Consent.create(consent());
    expect(created.noticeVersion).toBe(1);
    expect(created.ip).toBe('127.0.0.1');
  });

  it('is append-only, including bulk deletes', async () => {
    const created = await Consent.create(consent());
    await expect(Consent.deleteOne({ _id: created._id })).rejects.toThrow(/append-only/);
    await expect(Consent.deleteMany({})).rejects.toThrow(/append-only/);
    await expect(Consent.bulkWrite([{ deleteMany: { filter: {} } }])).rejects.toThrow(/append-only/);
  });
});

describe('ConsentToken model', () => {
  it('allows one document per patient', async () => {
    const patientId = new Types.ObjectId();
    const expiresAt = new Date(Date.now() + 1000);
    await ConsentToken.create({ patientId, tokenHash: 'a'.repeat(64), expiresAt });
    await expect(ConsentToken.create({ patientId, tokenHash: 'b'.repeat(64), expiresAt })).rejects.toMatchObject({
      code: 11000,
    });
  });

  it('has a unique token hash and a TTL index on expiresAt', async () => {
    const expiresAt = new Date(Date.now() + 1000);
    await ConsentToken.create({ patientId: new Types.ObjectId(), tokenHash: 'a'.repeat(64), expiresAt });
    await expect(
      ConsentToken.create({ patientId: new Types.ObjectId(), tokenHash: 'a'.repeat(64), expiresAt }),
    ).rejects.toMatchObject({ code: 11000 });
    const indexes = await ConsentToken.collection.indexes();
    expect(indexes.some((index) => index.key.expiresAt === 1 && index.expireAfterSeconds === 0)).toBe(true);
  });
});
