'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AUDIO_BITS_PER_SECOND,
  COUNTDOWN_SECONDS,
  MAX_VIDEO_SECONDS,
  VIDEO_BITS_PER_SECOND,
  baseMimeType,
  cameraConstraints,
  pickMimeType,
} from '@/lib/workout/videoRecording';

type RecorderStatus = 'idle' | 'opening' | 'ready' | 'countdown' | 'recording' | 'review' | 'denied' | 'no-camera' | 'unsupported' | 'failed';

type RecordedVideo = {
  blob: Blob;
  /** The file type without codecs: what the API is told. */
  mimeType: string;
  durationSeconds: number;
  /** A local address to play it back; revoked when it is discarded. */
  url: string;
};

const TICK_MS = 250;

const stopTracks = (stream: MediaStream | null) => stream?.getTracks().forEach((track) => track.stop());

const failureStatus = (error: unknown): RecorderStatus => {
  const name = error instanceof DOMException || error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-camera';
  return 'failed';
};

const canRecord = (): boolean =>
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

// The camera and the recording of one video, up to 60 s. The camera is only on while she is framing and recording:
// it is released when the video is done, so the light goes off. Nothing is uploaded here.
const useVideoRecorder = () => {
  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  const [seconds, setSeconds] = useState(0);
  const [video, setVideo] = useState<RecordedVideo | null>(null);
  const [limitReached, setLimitReached] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const openToken = useRef(0);
  const urlRef = useRef<string | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const releaseCamera = useCallback(() => {
    stopTracks(streamRef.current);
    streamRef.current = null;
    setStream(null);
  }, []);

  const discardVideo = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setVideo(null);
  }, []);

  const open = useCallback(async () => {
    discardVideo();
    setLimitReached(false);
    setSeconds(0);
    if (!canRecord()) {
      setStatus('unsupported');
      return;
    }
    const token = ++openToken.current;
    setStatus('opening');
    try {
      const opened = await navigator.mediaDevices.getUserMedia(cameraConstraints);
      // Closed while the permission was being asked: the camera must not stay on.
      if (token !== openToken.current) {
        stopTracks(opened);
        return;
      }
      streamRef.current = opened;
      setStream(opened);
      setStatus('ready');
    } catch (error) {
      if (token === openToken.current) setStatus(failureStatus(error));
    }
  }, [discardVideo]);

  const startRecording = useCallback(() => {
    const live = streamRef.current;
    if (!live) return;
    const mimeType = pickMimeType((type) => MediaRecorder.isTypeSupported(type));
    if (mimeType === null) {
      releaseCamera();
      setStatus('unsupported');
      return;
    }
    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(live, { mimeType, videoBitsPerSecond: VIDEO_BITS_PER_SECOND, audioBitsPerSecond: AUDIO_BITS_PER_SECOND });
    const startedAt = Date.now();
    recorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => {
      clearTimer();
      releaseCamera();
      recorderRef.current = null;
      setStatus('failed');
    };
    recorder.onstop = () => {
      clearTimer();
      releaseCamera();
      recorderRef.current = null;
      const type = baseMimeType(recorder.mimeType || mimeType);
      const blob = new Blob(chunks, { type });
      const durationSeconds = Math.min(MAX_VIDEO_SECONDS, Math.max(1, Math.round((Date.now() - startedAt) / 1000)));
      if (blob.size === 0) {
        setStatus('failed');
        return;
      }
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      setVideo({ blob, mimeType: type, durationSeconds, url });
      setSeconds(durationSeconds);
      setStatus('review');
    };

    recorder.start();
    setSeconds(0);
    setStatus('recording');
    // A moment, not a count: it still cuts on time if the tab slept. The cut itself is the 60 s mark.
    timerRef.current = window.setInterval(() => {
      const elapsed = Math.min(MAX_VIDEO_SECONDS, Math.floor((Date.now() - startedAt) / 1000));
      setSeconds(elapsed);
      if (elapsed >= MAX_VIDEO_SECONDS && recorder.state === 'recording') {
        setLimitReached(true);
        recorder.stop();
      }
    }, TICK_MS);
  }, [clearTimer, releaseCamera]);

  /** The 3-2-1, then the recording starts by itself. */
  const begin = useCallback(() => {
    if (!streamRef.current) return;
    clearTimer();
    setLimitReached(false);
    setCountdown(COUNTDOWN_SECONDS);
    setStatus('countdown');
    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      const left = COUNTDOWN_SECONDS - Math.floor((Date.now() - startedAt) / 1000);
      if (left > 0) {
        setCountdown(left);
        return;
      }
      clearTimer();
      startRecording();
    }, TICK_MS);
  }, [clearTimer, startRecording]);

  /** Back to the camera, from the countdown. */
  const cancelCountdown = useCallback(() => {
    clearTimer();
    setStatus('ready');
  }, [clearTimer]);

  const stop = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state === 'recording') recorder.stop();
  }, []);

  /** Throws the video away and opens the camera again. */
  const repeat = useCallback(() => open(), [open]);

  /** Leaves everything as it was: camera off, nothing kept. */
  const close = useCallback(() => {
    openToken.current += 1;
    clearTimer();
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== 'inactive') recorder.stop();
    }
    recorderRef.current = null;
    releaseCamera();
    discardVideo();
    setLimitReached(false);
    setSeconds(0);
    setStatus('idle');
  }, [clearTimer, discardVideo, releaseCamera]);

  useEffect(() => close, [close]);

  return { status, stream, countdown, seconds, video, limitReached, open, begin, cancelCountdown, stop, repeat, close };
};

type VideoRecorderState = ReturnType<typeof useVideoRecorder>;

export { useVideoRecorder };
export type { RecordedVideo, RecorderStatus, VideoRecorderState };
