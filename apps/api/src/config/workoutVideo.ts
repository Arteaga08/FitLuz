import type { WorkoutVideoStatus } from '@app/shared';

const WORKOUT_VIDEO_STATUSES = ['pending', 'ready', 'expired'] as const satisfies readonly WorkoutVideoStatus[];
const WORKOUT_VIDEO_CONTENT_TYPES = ['video/mp4', 'video/webm'] as const;
// A 60 s clip at 720p is 15 to 30 MB; this leaves room and still stops a file that is not a recording.
const WORKOUT_VIDEO_MAX_BYTES = 100 * 1024 * 1024;

export { WORKOUT_VIDEO_CONTENT_TYPES, WORKOUT_VIDEO_MAX_BYTES, WORKOUT_VIDEO_STATUSES };
