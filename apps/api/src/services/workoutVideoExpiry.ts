import type { Logger } from '../config/logger';
import { WORKOUT_VIDEO_PENDING_MAX_AGE_MS } from '../config/workoutVideo';
import type { VideoStorage } from '../integrations/videoStorage/videoStoragePort';
import { WorkoutVideo } from '../models/WorkoutVideo';
import { WorkoutVideoUpload } from '../models/WorkoutVideoUpload';
import type { AuditService } from './auditService';

type WorkoutVideoExpiryDeps = {
  storage: Pick<VideoStorage, 'remove'>;
  audit: Pick<AuditService, 'record'>;
  logger: Pick<Logger, 'warn'>;
};

type DueVideo = { _id: { toString: () => string }; key: string };
type ExpiryResult = { expired: number; discarded: number };

// Hard cap per tick: a backlog is worked off over several hours instead of one long run.
const BATCH_LIMIT = 500;

// What the hourly job and the patient delete cascade do to videos. Only counts are audited and logged, never keys.
const createWorkoutVideoExpiry = ({ storage, audit, logger }: WorkoutVideoExpiryDeps) => {
  // The object goes first: if the bucket fails the record stays as it was and the next tick tries again.
  // The record is claimed by status, so two replicas never count the same video twice.
  const expireReady = async (now: Date): Promise<number> => {
    const due = await WorkoutVideo.find({ status: 'ready', expiresAt: { $lte: now } })
      .select('key')
      .limit(BATCH_LIMIT)
      .lean<DueVideo[]>();
    let expired = 0;
    for (const video of due) {
      try {
        await storage.remove(video.key);
        const claimed = await WorkoutVideo.updateOne({ _id: video._id, status: 'ready' }, { $set: { status: 'expired' } });
        expired += claimed.modifiedCount;
      } catch {
        logger.warn({ operation: 'expire' }, 'Could not delete an expired video; it will be retried');
      }
    }
    return expired;
  };

  // An upload that never got confirmed: nothing to show, so the record goes too.
  const discardStalePending = async (now: Date): Promise<number> => {
    const stale = await WorkoutVideo.find({
      status: 'pending',
      createdAt: { $lt: new Date(now.getTime() - WORKOUT_VIDEO_PENDING_MAX_AGE_MS) },
    })
      .select('key')
      .limit(BATCH_LIMIT)
      .lean<DueVideo[]>();
    let discarded = 0;
    for (const video of stale) {
      try {
        await storage.remove(video.key);
        const claimed = await WorkoutVideo.deleteOne({ _id: video._id, status: 'pending' });
        discarded += claimed.deletedCount;
      } catch {
        logger.warn({ operation: 'discard' }, 'Could not delete a stale upload; it will be retried');
      }
    }
    return discarded;
  };

  const runTick = async (now: Date): Promise<ExpiryResult> => {
    const expired = await expireReady(now);
    const discarded = await discardStalePending(now);
    if (expired + discarded > 0) {
      await audit.record({ actorType: 'system', action: 'workout_video.expired', module: 'workouts', after: { count: expired + discarded } });
    }
    return { expired, discarded };
  };

  // Cascade step for patientService.remove. Every record goes whatever the bucket says: the patient is already gone, and
  // a failing bucket is reported (patient.cascade_failed) while its 15 day lifecycle rule finishes the objects.
  const purgeForPatient = async (patientId: string): Promise<void> => {
    const videos = await WorkoutVideo.find({ patientId }).select('key').lean<DueVideo[]>();
    const results = await Promise.allSettled(videos.map((video) => storage.remove(video.key)));
    await WorkoutVideo.deleteMany({ patientId });
    await WorkoutVideoUpload.deleteMany({ patientId });
    const failed = results.filter((result) => result.status === 'rejected').length;
    if (failed > 0) throw new Error(`Could not delete ${failed} video objects`);
  };

  return { runTick, purgeForPatient };
};

type WorkoutVideoExpiry = ReturnType<typeof createWorkoutVideoExpiry>;

export { createWorkoutVideoExpiry };
export type { ExpiryResult, WorkoutVideoExpiry };
