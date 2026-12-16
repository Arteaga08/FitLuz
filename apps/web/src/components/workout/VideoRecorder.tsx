'use client';

import type { ReactNode } from 'react';
import { deferred } from '@/components/ui/deferred';
import { Dialog } from '@/components/ui/Dialog';
import { DialogSkeleton } from '@/components/ui/DialogSkeleton';
import { messages } from '@/lib/messages/es-MX';
import type { RecorderBodyProps } from './RecorderBody';
import type { RecordedVideo } from './useVideoRecorder';

const text = messages.workout.recorder;

const body = deferred<RecorderBodyProps>(() => import('./RecorderBody').then((module) => module.RecorderBody), DialogSkeleton);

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
    <body.Component onUse={onUse} onCancel={onClose} fallback={fallback} />
  </Dialog>
);

const preloadVideoRecorder = body.preload;

export { VideoRecorder, preloadVideoRecorder };
