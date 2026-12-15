import type { mongo } from 'mongoose';
import { DEFAULT_EXERCISES } from '../config/libraryDefaults';
import { normalizeText } from '../utils/normalizeText';

type MeasureValue = 'reps_weight' | 'time';
type MigrationChange = { id: string; name: string; measure: MeasureValue };
type MigrationResult = { dryRun: boolean; changes: MigrationChange[]; toTime: number; toRepsWeight: number };

type ExerciseDoc = { name: string; nameKey?: string; measure?: string };

// The sample exercises measured by time; matched by name (accent- and case-insensitive), so the ones she created
// herself (like "Sentadilla Hack") are never guessed at.
const TIME_NAME_KEYS: ReadonlySet<string> = new Set(
  DEFAULT_EXERCISES.filter((item) => item.measure === 'time').map((item) => normalizeText(item.name)),
);

// Only touches exercises that have no `measure` yet, so running it again changes nothing and never overrides a
// value chosen afterwards. Exercises are never deleted: plans reference them by id. It works on the native
// collection so a dry run registers no models (and builds no indexes) on the database it reads.
const createExerciseMeasureMigration = (collection: mongo.Collection<ExerciseDoc>) => {
  const run = async ({ dryRun }: { dryRun: boolean }): Promise<MigrationResult> => {
    const pending = await collection.find({ measure: { $exists: false } }, { projection: { name: 1, nameKey: 1 } }).toArray();
    const rows = pending.map((row) => ({
      _id: row._id,
      change: {
        id: row._id.toString(),
        name: row.name,
        measure: (TIME_NAME_KEYS.has(row.nameKey ?? normalizeText(row.name)) ? 'time' : 'reps_weight') as MeasureValue,
      },
    }));

    if (!dryRun) {
      // The `measure` filter is repeated so a concurrent edit is never overwritten.
      for (const measure of ['time', 'reps_weight'] as const) {
        const ids = rows.filter((row) => row.change.measure === measure).map((row) => row._id);
        if (ids.length > 0) await collection.updateMany({ _id: { $in: ids }, measure: { $exists: false } }, { $set: { measure } });
      }
    }

    const changes = rows.map((row) => row.change);
    const toTime = changes.filter((change) => change.measure === 'time').length;
    return { dryRun, changes, toTime, toRepsWeight: changes.length - toTime };
  };

  return { run };
};

export { createExerciseMeasureMigration, TIME_NAME_KEYS };
export type { MigrationChange, MigrationResult };
