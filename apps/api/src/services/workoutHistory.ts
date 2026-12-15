import type { Types } from 'mongoose';
import { WorkoutLog } from '../models/WorkoutLog';
import { AppError } from '../utils/AppError';
import type { StoredWorkoutContent, WorkoutLogCodec } from './workoutLogCodec';
import { pairedEntry, summarizeWorkout } from './workoutProgress';

type EncryptedLog = { _id: Types.ObjectId; date: Date; createdAt: Date; data: string };
type OpenedLog<T extends EncryptedLog> = { doc: T; content: StoredWorkoutContent };

// An entry with no set done is not a time the exercise was done.
const doneEntries = ({ exercises }: StoredWorkoutContent) => exercises.filter((exercise) => exercise.sets.some((set) => set.done));
const doneExerciseIds = (content: StoredWorkoutContent): string[] => doneEntries(content).map((exercise) => exercise.exerciseId);

// The exercises whose last time is not among the logs themselves. They come oldest first.
const notSeenBefore = (logs: readonly OpenedLog<EncryptedLog>[]): Set<string> => {
  const seen = new Set<string>();
  const wanted = new Set<string>();
  for (const { content } of logs) {
    for (const { exerciseId } of content.exercises) if (!seen.has(exerciseId)) wanted.add(exerciseId);
    for (const exerciseId of doneExerciseIds(content)) seen.add(exerciseId);
  }
  return wanted;
};

// What a patient's logs are compared with. Progress is never stored: it is worked out on every read.
const createWorkoutHistory = ({ codec }: { codec: Pick<WorkoutLogCodec, 'decrypt'> }) => {
  // A log that cannot be opened only costs what it would have added (the codec reports its id).
  const openIfReadable = (doc: EncryptedLog): StoredWorkoutContent | null => {
    try {
      return codec.decrypt(doc._id.toString(), doc.data);
    } catch (error) {
      if (error instanceof AppError) return null;
      throw error;
    }
  };

  // Walks back from `before` until every wanted exercise has shown up with a set done, however old. The content is
  // encrypted, so it cannot be asked to the database. The patient id is always in the filter.
  const findLastTimes = async (patientId: string, before: EncryptedLog, wanted: Set<string>) => {
    const found = new Map<string, StoredWorkoutContent>();
    if (wanted.size === 0) return found;
    const older = WorkoutLog.find({
      patientId,
      // Two sessions of the same day go in the order they were created.
      $or: [{ date: { $lt: before.date } }, { date: before.date, createdAt: { $lt: before.createdAt } }],
    })
      .sort({ date: -1, createdAt: -1 })
      .select('+data')
      .lean<EncryptedLog[]>()
      .cursor();
    // Closed by hand: leaving the loop early does not close a Mongoose cursor.
    try {
      for await (const doc of older) {
        const content = openIfReadable(doc as EncryptedLog);
        if (!content) continue;
        for (const exerciseId of doneExerciseIds(content)) if (wanted.delete(exerciseId)) found.set(exerciseId, content);
        if (wanted.size === 0) break;
      }
    } finally {
      await older.close();
    }
    return found;
  };

  // Each exercise against the last time the patient did that same exercise, whatever the day or the routine. The logs
  // come oldest first and must be every readable log between the first and the last of them.
  const summarize = async <T extends EncryptedLog>(patientId: string, logs: readonly OpenedLog<T>[]) => {
    const first = logs[0];
    if (!first) return [];
    const lastTime = await findLastTimes(patientId, first.doc, notSeenBefore(logs));
    return logs.map(({ doc, content }) => {
      const previous = content.exercises.map((exercise, index) => {
        const last = lastTime.get(exercise.exerciseId);
        return last && pairedEntry(doneEntries(last), content.exercises, index);
      });
      const result = { doc, content, ...summarizeWorkout(content, previous) };
      for (const exerciseId of doneExerciseIds(content)) lastTime.set(exerciseId, content);
      return result;
    });
  };

  return { openIfReadable, summarize };
};

export { createWorkoutHistory };
export type { OpenedLog };
