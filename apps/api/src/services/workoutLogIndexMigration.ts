import type { mongo } from 'mongoose';

type IndexMigrationResult = {
  dryRun: boolean;
  hadOldIndex: boolean;
  hadNewIndex: boolean;
  duplicates: number;
  created: boolean;
  dropped: boolean;
};

const OLD_INDEX_NAME = 'patientId_1_date_1';
const NEW_INDEX_KEY = { patientId: 1, date: 1, sessionDay: 1 } as const;
const NEW_INDEX_NAME = 'patientId_1_date_1_sessionDay_1';

// F7x block 3: the unique index of a workout log goes from patientId + date to patientId + date + sessionDay, so a
// patient can log more than one session a day. The new index is created before the old one is dropped, so the
// collection is never left without a unique index. No document is touched. It works on the native collection so a
// dry run builds nothing. Running it again changes nothing.
const createWorkoutLogIndexMigration = (collection: mongo.Collection) => {
  const indexNames = async (): Promise<Set<string>> => {
    try {
      return new Set((await collection.indexes()).map((index) => index.name ?? ''));
    } catch {
      // The collection does not exist yet: nothing to migrate.
      return new Set();
    }
  };

  // The new key is looser than the old one, so this should always be 0; counted anyway so the dry run proves it.
  const countDuplicates = async (): Promise<number> => {
    const rows = await collection
      .aggregate<{ n: number }>([
        { $group: { _id: { patientId: '$patientId', date: '$date', sessionDay: '$sessionDay' }, n: { $sum: 1 } } },
        { $match: { n: { $gt: 1 } } },
      ])
      .toArray();
    return rows.length;
  };

  const run = async ({ dryRun }: { dryRun: boolean }): Promise<IndexMigrationResult> => {
    const names = await indexNames();
    const hadOldIndex = names.has(OLD_INDEX_NAME);
    const hadNewIndex = names.has(NEW_INDEX_NAME);
    const duplicates = await countDuplicates();
    const result: IndexMigrationResult = { dryRun, hadOldIndex, hadNewIndex, duplicates, created: false, dropped: false };
    if (dryRun || duplicates > 0) return result;

    if (!hadNewIndex) {
      await collection.createIndex(NEW_INDEX_KEY, { unique: true, name: NEW_INDEX_NAME });
      result.created = true;
    }
    if (hadOldIndex) {
      await collection.dropIndex(OLD_INDEX_NAME);
      result.dropped = true;
    }
    return result;
  };

  return { run };
};

export { createWorkoutLogIndexMigration, NEW_INDEX_NAME, OLD_INDEX_NAME };
export type { IndexMigrationResult };
