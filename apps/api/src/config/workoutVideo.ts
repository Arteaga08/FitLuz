import type { WorkoutVideoStatus } from '@app/shared';

const WORKOUT_VIDEO_STATUSES = ['pending', 'ready', 'expired'] as const satisfies readonly WorkoutVideoStatus[];
const WORKOUT_VIDEO_CONTENT_TYPES = ['video/mp4', 'video/webm'] as const;
// A 60 s clip at 720p is 15 to 30 MB; this leaves room and still stops a file that is not a recording.
const WORKOUT_VIDEO_MAX_BYTES = 100 * 1024 * 1024;

// A video lives 14 days from the moment it is confirmed.
const WORKOUT_VIDEO_RETENTION_DAYS = 14;
// An upload that was never confirmed is cleaned up after this long.
const WORKOUT_VIDEO_PENDING_MAX_AGE_MS = 60 * 60 * 1000;
// How often the expiry job runs.
const WORKOUT_VIDEO_EXPIRY_INTERVAL_MS = 60 * 60 * 1000;
// Upload requests per patient in the last 24 hours, whatever happened to them.
const WORKOUT_VIDEO_DAILY_LIMIT = 30;
// Its own budget, apart from every other limiter: counted per patient, not per IP.
const WORKOUT_VIDEO_UPLOAD_RATE_LIMIT = { windowMs: 15 * 60 * 1000, limit: 20 };
// What the confirm reads from the start of the object to check its real format.
const WORKOUT_VIDEO_HEADER_BYTES = 16;

export {
  WORKOUT_VIDEO_CONTENT_TYPES,
  WORKOUT_VIDEO_DAILY_LIMIT,
  WORKOUT_VIDEO_EXPIRY_INTERVAL_MS,
  WORKOUT_VIDEO_HEADER_BYTES,
  WORKOUT_VIDEO_MAX_BYTES,
  WORKOUT_VIDEO_PENDING_MAX_AGE_MS,
  WORKOUT_VIDEO_RETENTION_DAYS,
  WORKOUT_VIDEO_STATUSES,
  WORKOUT_VIDEO_UPLOAD_RATE_LIMIT,
};
