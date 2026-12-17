import type { mongo } from 'mongoose';

type DevicesMigrationResult = { dryRun: boolean; pending: number; converted: number; hadOldIndex: boolean; dropped: boolean };

const OLD_INDEX_NAME = 'deviceHash_1';
const PENDING = { deviceHash: { $exists: true } };

// Personal link: the single `deviceHash` of an access becomes the list `devices`, so a patient can be recognized in
// more than one browser. It works on the native collection, where the old field is still visible. Running it again
// changes nothing. The new index is created by the API when it starts.
const createPortalDevicesMigration = (collection: mongo.Collection) => {
  const hasOldIndex = async (): Promise<boolean> => {
    try {
      return (await collection.indexes()).some((index) => index.name === OLD_INDEX_NAME);
    } catch {
      // The collection does not exist yet: nothing to migrate.
      return false;
    }
  };

  const run = async ({ dryRun }: { dryRun: boolean }): Promise<DevicesMigrationResult> => {
    const hadOldIndex = await hasOldIndex();
    const pending = await collection.countDocuments(PENDING);
    const result: DevicesMigrationResult = { dryRun, pending, converted: 0, hadOldIndex, dropped: false };
    if (dryRun) return result;

    const seenAt = { $ifNull: ['$lastLoginAt', { $ifNull: ['$updatedAt', '$$NOW'] }] };
    const { modifiedCount } = await collection.updateMany(PENDING, [
      { $set: { devices: [{ hash: '$deviceHash', createdAt: seenAt, lastUsedAt: seenAt }] } },
      { $unset: 'deviceHash' },
    ]);
    result.converted = modifiedCount;
    if (hadOldIndex) {
      await collection.dropIndex(OLD_INDEX_NAME);
      result.dropped = true;
    }
    return result;
  };

  return { run };
};

export { createPortalDevicesMigration, OLD_INDEX_NAME };
export type { DevicesMigrationResult };
