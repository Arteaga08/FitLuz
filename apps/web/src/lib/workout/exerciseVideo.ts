import type { WorkoutVideoDto } from '@app/shared';

// After this many failed uploads she is offered WhatsApp as the way out.
const FAILURES_BEFORE_WHATSAPP = 2;

/** Where the upload of one exercise is. A video already kept is not here: it comes from the log. */
type UploadState =
  | { phase: 'idle' }
  | { phase: 'preparing' }
  | { phase: 'uploading'; percent: number }
  | { phase: 'confirming' }
  | { phase: 'failed'; message: string; failures: number };

const IDLE: UploadState = { phase: 'idle' };

const isBusy = (state: UploadState): boolean => state.phase === 'preparing' || state.phase === 'uploading' || state.phase === 'confirming';

const offersWhatsApp = (state: UploadState): boolean => state.phase === 'failed' && state.failures >= FAILURES_BEFORE_WHATSAPP;

/** A ready video that has not run out yet. */
const isAvailable = (video: WorkoutVideoDto, now: Date = new Date()): boolean =>
  video.status === 'ready' && (video.expiresAt === null || new Date(video.expiresAt) > now);

/** The video of one exercise: the one that is ready, or else the last one that was there (to say it is gone). */
const videoOfEntry = (videos: readonly WorkoutVideoDto[], entryId: string | undefined): WorkoutVideoDto | null => {
  if (entryId === undefined) return null;
  const own = videos.filter((video) => video.entryId === entryId && video.status !== 'pending');
  const ready = own.find((video) => video.status === 'ready');
  if (ready) return ready;
  return own.reduce<WorkoutVideoDto | null>((latest, video) => (latest === null || (video.readyAt ?? '') > (latest.readyAt ?? '') ? video : latest), null);
};

/** The list after a video was kept: it replaces whatever the exercise had. */
const withVideo = (videos: readonly WorkoutVideoDto[], video: WorkoutVideoDto): WorkoutVideoDto[] => [
  ...videos.filter((item) => item.entryId !== video.entryId),
  video,
];

const withoutVideo = (videos: readonly WorkoutVideoDto[], videoId: string): WorkoutVideoDto[] => videos.filter((video) => video.id !== videoId);

export { FAILURES_BEFORE_WHATSAPP, IDLE, isAvailable, isBusy, offersWhatsApp, videoOfEntry, withVideo, withoutVideo };
export type { UploadState };
