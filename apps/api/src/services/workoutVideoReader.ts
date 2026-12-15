import type { WorkoutVideoDto } from '@app/shared';
import { WorkoutVideo } from '../models/WorkoutVideo';

type StoredVideo = {
  _id: { toString: () => string };
  entryId: string;
  status: WorkoutVideoDto['status'];
  readyAt?: Date | null;
  expiresAt?: Date | null;
};

// A video past its day is gone for everyone, even if the hourly job has not removed it yet.
const isPastDue = (video: Pick<StoredVideo, 'expiresAt'>, now: Date): boolean => Boolean(video.expiresAt && video.expiresAt <= now);

// Never the key nor a url: those are asked for one video at a time.
const toVideoDto = (video: StoredVideo, now: Date): WorkoutVideoDto => ({
  id: video._id.toString(),
  entryId: video.entryId,
  status: video.status === 'ready' && isPastDue(video, now) ? 'expired' : video.status,
  readyAt: video.readyAt?.toISOString() ?? null,
  expiresAt: video.expiresAt?.toISOString() ?? null,
});

// What the workout log needs to know about the videos of its exercises. Every query carries the patient id.
const createWorkoutVideoReader = ({ now = () => new Date() }: { now?: () => Date } = {}) => {
  // Ready and expired ones, by log. A pending one is an upload in progress, not a video yet.
  const listForLogs = async (patientId: string, logIds: readonly string[]): Promise<Map<string, WorkoutVideoDto[]>> => {
    const byLog = new Map<string, WorkoutVideoDto[]>();
    if (logIds.length === 0) return byLog;
    const videos = await WorkoutVideo.find({ patientId, logId: { $in: logIds }, status: { $in: ['ready', 'expired'] } })
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    const at = now();
    for (const video of videos) {
      const key = video.logId.toString();
      byLog.set(key, [...(byLog.get(key) ?? []), toVideoDto(video, at)]);
    }
    return byLog;
  };

  // The exercises of a log that have a video the patient can still play.
  const entryIdsWithVideo = async (patientId: string, logId: string): Promise<Set<string>> => {
    const videos = await WorkoutVideo.find({ patientId, logId, status: 'ready' }).select('entryId expiresAt').lean();
    const at = now();
    return new Set(videos.filter((video) => !isPastDue(video, at)).map((video) => video.entryId));
  };

  return { listForLogs, entryIdsWithVideo };
};

type WorkoutVideoReader = ReturnType<typeof createWorkoutVideoReader>;

export { createWorkoutVideoReader, isPastDue, toVideoDto };
export type { StoredVideo, WorkoutVideoReader };
