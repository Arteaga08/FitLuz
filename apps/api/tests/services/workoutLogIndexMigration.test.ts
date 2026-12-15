import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { WorkoutLog } from '../../src/models/WorkoutLog';
import { createWorkoutLogIndexMigration, NEW_INDEX_NAME, OLD_INDEX_NAME } from '../../src/services/workoutLogIndexMigration';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('workout_log_index_migration_test');

const DAY = new Date('2026-12-10T00:00:00.000Z');
const OTHER_DAY = new Date('2026-12-11T00:00:00.000Z');

// The collection as it was before block 3: only the old unique index.
const legacyCollection = async () => {
  await WorkoutLog.init();
  await WorkoutLog.collection.dropIndexes();
  await WorkoutLog.collection.createIndex({ patientId: 1, date: 1 }, { unique: true, name: OLD_INDEX_NAME });
  const patientId = new Types.ObjectId();
  await WorkoutLog.collection.insertOne({ patientId, planId: new Types.ObjectId(), date: DAY, sessionDay: OTHER_DAY, version: 3, data: 'x' });
  return patientId;
};

const indexNames = async () => (await WorkoutLog.collection.indexes()).map((index) => index.name);

describe('workoutLogIndexMigration', () => {
  it('a dry run reports what it would do and writes nothing', async () => {
    await legacyCollection();
    const result = await createWorkoutLogIndexMigration(WorkoutLog.collection).run({ dryRun: true });
    expect(result).toMatchObject({ dryRun: true, hadOldIndex: true, hadNewIndex: false, duplicates: 0, created: false, dropped: false });
    expect(await indexNames()).toContain(OLD_INDEX_NAME);
    expect(await indexNames()).not.toContain(NEW_INDEX_NAME);
  });

  it('creates the new index, drops the old one and leaves every document as it was', async () => {
    const patientId = await legacyCollection();
    const result = await createWorkoutLogIndexMigration(WorkoutLog.collection).run({ dryRun: false });
    expect(result).toMatchObject({ created: true, dropped: true });
    const names = await indexNames();
    expect(names).toContain(NEW_INDEX_NAME);
    expect(names).not.toContain(OLD_INDEX_NAME);
    const [doc] = await WorkoutLog.collection.find().toArray();
    expect(doc).toMatchObject({ patientId, date: DAY, sessionDay: OTHER_DAY, version: 3 });
  });

  it('then allows a second session the same day, and still refuses the same session twice', async () => {
    const patientId = await legacyCollection();
    await createWorkoutLogIndexMigration(WorkoutLog.collection).run({ dryRun: false });
    const row = (sessionDay: Date) => ({ patientId, planId: new Types.ObjectId(), date: DAY, sessionDay, version: 1, data: 'x' });
    await expect(WorkoutLog.collection.insertOne(row(DAY))).resolves.toBeDefined();
    await expect(WorkoutLog.collection.insertOne(row(DAY))).rejects.toThrow(/duplicate key/);
  });

  it('running it again changes nothing', async () => {
    await legacyCollection();
    const migration = createWorkoutLogIndexMigration(WorkoutLog.collection);
    await migration.run({ dryRun: false });
    const again = await migration.run({ dryRun: false });
    expect(again).toMatchObject({ hadOldIndex: false, hadNewIndex: true, created: false, dropped: false });
  });
});
