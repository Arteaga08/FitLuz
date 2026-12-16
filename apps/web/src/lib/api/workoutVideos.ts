import type { WorkoutVideoDto } from '@app/shared';
import { api } from './client';

type UploadRequest = { videoId: string; uploadUrl: string; expiresAt: string };
type SignedVideoUrl = { url: string; expiresAt: string };

// The patient's videos. The API takes her from the session: no route here carries a patient id.
const portalVideosApi = {
  /** Asks for a place to upload the video of one exercise of a saved log. */
  requestUpload: (logId: string, body: { entryId: string; contentType: string; sizeBytes: number }) =>
    api.post<UploadRequest>(`/portal/workout-logs/${encodeURIComponent(logId)}/videos`, body),
  /** Tells the API the upload is done; it checks size and type, and returns the video as it is kept. */
  confirm: async (videoId: string): Promise<WorkoutVideoDto> =>
    (await api.post<{ video: WorkoutVideoDto }>(`/portal/workout-videos/${encodeURIComponent(videoId)}/confirm`)).video,
  /** A link to watch it that works for 10 minutes: never kept, never shown. */
  readUrl: (videoId: string) => api.get<SignedVideoUrl>(`/portal/workout-videos/${encodeURIComponent(videoId)}/url`),
  remove: (videoId: string) => api.delete(`/portal/workout-videos/${encodeURIComponent(videoId)}`),
};

// Her side: she watches the videos of one patient, and never uploads or deletes them.
const patientVideosApi = {
  readUrl: (patientId: string, videoId: string) =>
    api.get<SignedVideoUrl>(`/patients/${encodeURIComponent(patientId)}/workout-videos/${encodeURIComponent(videoId)}/url`),
};

export { patientVideosApi, portalVideosApi };
export type { SignedVideoUrl, UploadRequest };
