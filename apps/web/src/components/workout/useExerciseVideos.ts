'use client';

import type { WorkoutVideoDto } from '@app/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api/client';
import { portalVideosApi } from '@/lib/api/workoutVideos';
import { messages } from '@/lib/messages/es-MX';
import { IDLE, isBusy, withVideo, withoutVideo, type UploadState } from '@/lib/workout/exerciseVideo';
import type { SessionLog } from '@/lib/workout/sessionDraft';
import { VideoUploadError, putVideo } from '@/lib/workout/videoUpload';
import type { RecordedVideo } from './useVideoRecorder';

const text = messages.workout.videos;

type Options = {
  /** The videos the log came with. */
  initial: WorkoutVideoDto[];
  /** The log as the server keeps it, saved first when it is not yet: a video needs the id of the log and of the exercise. */
  ensureSaved: () => Promise<SessionLog | null>;
};

// What is needed to try again: the video she recorded, kept in memory until it is up or she gives up.
type Job = { blob: Blob; mimeType: string; failures: number; controller: AbortController | null };

class NotSavedError extends Error {}

const failureMessage = (error: unknown): string => {
  if (error instanceof NotSavedError) return text.saveFirst;
  // The API writes its 4xx for her (the limit of the day, a file that is not a video); anything else is a plain failure.
  if (error instanceof ApiError && error.status !== 0 && error.status < 500) return error.message;
  return text.failed;
};

/**
 * The videos of the exercises of the day and the upload of each one: save the session if needed, ask for a place,
 * send it with its progress, and confirm. Cancel and Reintentar work on the video she recorded, kept in memory.
 */
const useExerciseVideos = ({ initial, ensureSaved }: Options) => {
  const [videos, setVideos] = useState(initial);
  const [uploads, setUploads] = useState<Record<number, UploadState>>({});
  const jobs = useRef(new Map<number, Job>());
  const stateRef = useRef<Record<number, UploadState>>({});

  const setUpload = useCallback((index: number, state: UploadState) => {
    stateRef.current = { ...stateRef.current, [index]: state };
    setUploads(stateRef.current);
  }, []);

  const run = useCallback(
    async (index: number) => {
      const job = jobs.current.get(index);
      if (!job) return;
      const controller = new AbortController();
      job.controller = controller;
      const { signal } = controller;
      setUpload(index, { phase: 'preparing' });
      try {
        const log = await ensureSaved();
        const entryId = log?.exercises[index]?.id;
        if (signal.aborted) return setUpload(index, IDLE);
        if (!log?.id || !entryId) throw new NotSavedError();
        const slot = await portalVideosApi.requestUpload(log.id, { entryId, contentType: job.mimeType, sizeBytes: job.blob.size });
        if (signal.aborted) return setUpload(index, IDLE);
        setUpload(index, { phase: 'uploading', percent: 0 });
        await putVideo({
          url: slot.uploadUrl,
          blob: job.blob,
          contentType: job.mimeType,
          signal,
          onProgress: (percent) => setUpload(index, { phase: 'uploading', percent }),
        });
        setUpload(index, { phase: 'confirming' });
        const kept = await portalVideosApi.confirm(slot.videoId);
        jobs.current.delete(index);
        setVideos((current) => withVideo(current, kept));
        setUpload(index, IDLE);
      } catch (error) {
        if (signal.aborted || (error instanceof VideoUploadError && error.kind === 'aborted')) return setUpload(index, IDLE);
        job.failures += 1;
        setUpload(index, { phase: 'failed', message: failureMessage(error), failures: job.failures });
      }
    },
    [ensureSaved, setUpload],
  );

  /** She kept the recording of this exercise: it goes up. */
  const upload = useCallback(
    (index: number, video: Pick<RecordedVideo, 'blob' | 'mimeType'>) => {
      if (isBusy(stateRef.current[index] ?? IDLE)) return;
      jobs.current.set(index, { blob: video.blob, mimeType: video.mimeType, failures: 0, controller: null });
      void run(index);
    },
    [run],
  );

  const retry = useCallback(
    (index: number) => {
      if (!isBusy(stateRef.current[index] ?? IDLE)) void run(index);
    },
    [run],
  );

  /** Stops the upload and forgets the recording. What was half uploaded is cleaned up by the API. */
  const cancel = useCallback(
    (index: number) => {
      jobs.current.get(index)?.controller?.abort();
      jobs.current.delete(index);
      setUpload(index, IDLE);
    },
    [setUpload],
  );

  /** Deletes the video from the API; throws what the API says, for the dialog to show. */
  const remove = useCallback(async (videoId: string) => {
    await portalVideosApi.remove(videoId);
    setVideos((current) => withoutVideo(current, videoId));
  }, []);

  // Leaving the screen stops what is on its way.
  useEffect(() => {
    const open = jobs.current;
    return () => open.forEach((job) => job.controller?.abort());
  }, []);

  return { videos, uploads, upload, retry, cancel, remove };
};

type ExerciseVideos = ReturnType<typeof useExerciseVideos>;

export { useExerciseVideos };
export type { ExerciseVideos };
