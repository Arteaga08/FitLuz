'use client';

import { deferred } from '@/components/ui/deferred';
import { Dialog } from '@/components/ui/Dialog';
import { DialogSkeleton } from '@/components/ui/DialogSkeleton';
import { portalVideosApi } from '@/lib/api/workoutVideos';
import { messages } from '@/lib/messages/es-MX';
import type { PlayerBodyProps, ReadUrl } from './PlayerBody';

const text = messages.workout.videos;

const body = deferred<PlayerBodyProps>(() => import('./PlayerBody').then((module) => module.PlayerBody), DialogSkeleton);

type VideoPlayerDialogProps = {
  /** The video to watch; null keeps it closed. */
  videoId: string | null;
  onClose: () => void;
  /** Who asks for the link; the patient by default. */
  readUrl?: ReadUrl;
  title?: string;
  loadingText?: string;
};

const VideoPlayerDialog = ({ videoId, onClose, readUrl = portalVideosApi.readUrl, title = text.playerTitle, loadingText = text.playerLoading }: VideoPlayerDialogProps) => (
  <Dialog open={videoId !== null} onClose={onClose} title={title}>
    {videoId !== null && <body.Component key={videoId} videoId={videoId} readUrl={readUrl} loadingText={loadingText} onClose={onClose} />}
  </Dialog>
);

const preloadVideoPlayer = body.preload;

export { VideoPlayerDialog, preloadVideoPlayer };
