'use client';

import { RecordIcon } from '@/components/icons/glyphs/RecordIcon';
import { StopIcon } from '@/components/icons/glyphs/StopIcon';
import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { messages } from '@/lib/messages/es-MX';
import { MAX_VIDEO_SECONDS } from '@/lib/workout/videoRecording';
import { useVideoRecorder, type RecordedVideo } from './useVideoRecorder';

const text = messages.workout.recorder;

const FAILURES = { denied: text.denied, 'no-camera': text.noCamera, unsupported: text.unsupported, failed: text.failed } as const;

const frame = 'relative grid w-full place-items-center overflow-hidden rounded-control bg-black';

// What the camera sees, shown mirrored by the browser's own preview: muted, or it would echo.
const LivePreview = ({ stream }: { stream: MediaStream }) => {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay muted playsInline aria-label={text.preview} className="max-h-[60dvh] w-full object-contain" />;
};

const RecorderBody = ({ onUse, onCancel, fallback }: { onUse: (video: RecordedVideo) => void; onCancel: () => void; fallback?: ReactNode }) => {
  const recorder = useVideoRecorder();
  const { status, stream, countdown, seconds, video, limitReached } = recorder;

  // The camera opens when the box opens; leaving the box turns it off (the hook does it on unmount).
  const { open } = recorder;
  useEffect(() => {
    void open();
  }, [open]);

  // Taking the video out of the box by closing it mid-recording would lose it: only Detener ends it.
  useDialogLock(status === 'recording' || status === 'countdown');

  const failure = status in FAILURES ? FAILURES[status as keyof typeof FAILURES] : null;

  return (
    <div className="flex flex-col gap-4">
      {status === 'review' && video ? (
        <div className={frame}>
          <video src={video.url} controls playsInline aria-label={text.review} className="max-h-[60dvh] w-full object-contain" />
        </div>
      ) : (
        <div className={`${frame} min-h-48`}>
          {stream && <LivePreview stream={stream} />}
          {status === 'opening' && <p className="absolute text-sm font-semibold text-white">{text.starting}</p>}
          {status === 'countdown' && (
            <p aria-label={text.countdownAria(countdown)} className="absolute text-8xl font-bold text-white drop-shadow">
              {countdown}
            </p>
          )}
          {status === 'recording' && (
            <p className="absolute top-3 left-3 flex items-center gap-2 rounded-control bg-black/60 px-3 py-1 text-sm font-semibold text-white tabular-nums">
              <RecordIcon weight="fill" size={14} aria-hidden="true" className="animate-pulse text-error" />
              {seconds} s · {text.remaining(MAX_VIDEO_SECONDS - seconds)}
            </p>
          )}
        </div>
      )}

      {failure && <InlineError>{failure}</InlineError>}
      {failure && fallback}
      {limitReached && status === 'review' && <p className="text-sm text-muted">{text.limit}</p>}

      <div className="flex flex-wrap justify-end gap-2">
        {status === 'ready' && (
          <>
            <Button variant="ghost" onClick={onCancel}>
              {text.cancel}
            </Button>
            <Button onClick={recorder.begin}>
              <RecordIcon weight="fill" size={18} aria-hidden="true" />
              {text.start}
            </Button>
          </>
        )}
        {status === 'countdown' && (
          <Button variant="ghost" onClick={recorder.cancelCountdown}>
            {text.cancel}
          </Button>
        )}
        {status === 'recording' && (
          <Button variant="danger" onClick={recorder.stop}>
            <StopIcon weight="fill" size={18} aria-hidden="true" />
            {text.stop}
          </Button>
        )}
        {status === 'review' && video && (
          <>
            <Button variant="secondary" onClick={() => void recorder.repeat()}>
              {text.repeat}
            </Button>
            <Button onClick={() => onUse(video)}>{text.use}</Button>
          </>
        )}
        {(status === 'denied' || status === 'no-camera' || status === 'failed') && (
          <>
            <Button variant="ghost" onClick={onCancel}>
              {text.cancel}
            </Button>
            <Button onClick={() => void recorder.open()}>{text.retry}</Button>
          </>
        )}
        {status === 'unsupported' && (
          <Button variant="secondary" onClick={onCancel}>
            {messages.common.close}
          </Button>
        )}
      </div>
    </div>
  );
};

type VideoRecorderProps = {
  open: boolean;
  /** She keeps the video: it is yours to upload, the recorder forgets it. */
  onUse: (video: RecordedVideo) => void;
  onClose: () => void;
  /** Shown when the camera does not work: the other way to get the video to her nutritionist. */
  fallback?: ReactNode;
};

// Records one video of an exercise: 720p, a 3-2-1, and it cuts at 60 s. Then "Usar" or "Repetir".
const VideoRecorder = ({ open, onUse, onClose, fallback }: VideoRecorderProps) => (
  <Dialog open={open} onClose={onClose} title={text.title} keepOnBackdrop>
    <RecorderBody onUse={onUse} onCancel={onClose} fallback={fallback} />
  </Dialog>
);

export { VideoRecorder };
