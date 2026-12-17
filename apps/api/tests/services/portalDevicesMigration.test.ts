import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { PatientAccess } from '../../src/models/PatientAccess';
import { createPortalDevicesMigration, OLD_INDEX_NAME } from '../../src/services/portalDevicesMigration';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('portal_devices_migration_test');

const LAST_LOGIN = new Date('2026-12-10T12:00:00.000Z');

// The collection as it was: one `deviceHash` per access, with its own unique index.
const legacyCollection = async () => {
  await PatientAccess.init();
  await PatientAccess.collection.createIndex({ deviceHash: 1 }, { unique: true, sparse: true, name: OLD_INDEX_NAME });
  await PatientAccess.collection.insertMany([
    { patientId: new Types.ObjectId(), status: 'active', deviceHash: 'a'.repeat(64), lastLoginAt: LAST_LOGIN },
    { patientId: new Types.ObjectId(), status: 'revoked' },
  ]);
};

const run = (dryRun: boolean) => createPortalDevicesMigration(PatientAccess.collection).run({ dryRun });
const indexNames = async () => (await PatientAccess.collection.indexes()).map((index) => index.name);
const documents = () => PatientAccess.collection.find({}, { sort: { status: 1 } }).toArray();

describe('portalDevicesMigration', () => {
  it('a dry run reports what it would do and writes nothing', async () => {
    await legacyCollection();
    expect(await run(true)).toEqual({ dryRun: true, pending: 1, converted: 0, hadOldIndex: true, dropped: false });
    expect(await indexNames()).toContain(OLD_INDEX_NAME);
    expect((await documents())[0]?.deviceHash).toBe('a'.repeat(64));
  });

  it('moves the recognized phone into the list and drops the old index, only once', async () => {
    await legacyCollection();
    expect(await run(false)).toMatchObject({ converted: 1, dropped: true });
    const [active, revoked] = await documents();
    expect(active).not.toHaveProperty('deviceHash');
    expect(active?.devices).toEqual([{ hash: 'a'.repeat(64), createdAt: LAST_LOGIN, lastUsedAt: LAST_LOGIN }]);
    expect(revoked).not.toHaveProperty('devices');
    expect(await indexNames()).not.toContain(OLD_INDEX_NAME);
    expect(await run(false)).toMatchObject({ pending: 0, converted: 0, dropped: false });
  });
});
