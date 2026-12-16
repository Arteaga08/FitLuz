'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { InlineError } from '@/components/ui/InlineError';
import { ApiError } from '@/lib/api/client';
import { useResource } from '@/lib/api/useResource';
import { portalVideosApi } from '@/lib/api/workoutVideos';
import { messages } from '@/lib/messages/es-MX';

const text = messages.workout.videos;

// The link to watch it, or the word that it is gone (the API answers 404 once it expired).
type Link = { url: string } | { gone: true };

const fetchLink = async (videoId: string): Promise<Link> => {
  try {
    return { url: (await portalVideosApi.readUrl(videoId)).url };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { gone: true };
    throw error;
  }
};

// Asks for the link when it opens and again, once, if the browser says it can no longer play it (it lasts 10 minutes).
// The link lives only here: it is not kept and not written anywhere.
const PlayerBody = ({ videoId, onClose }: { videoId: string; onClose: () => void }) => {
  const [renewals, setRenewals] = useState(0);
  const [playFailed, setPlayFailed] = useState(false);
  const link = useResource(`video-link-${videoId}`, () => fetchLink(videoId), String(renewals));

  const onPlayError = () => {
    if (renewals === 0) setRenewals(1);
    else setPlayFailed(true);
  };
  const retry = () => {
    setPlayFailed(false);
    link.retry();
  };

  const gone = link.data !== undefined && 'gone' in link.data;
  const failed = !gone && (link.error !== undefined || playFailed);
  const url = link.data !== undefined && 'url' in link.data ? link.data.url : null;

  return (
    <div className="flex flex-col gap-4">
      {link.data === undefined && !failed && <p className="grid min-h-48 place-items-center rounded-control bg-black text-sm font-semibold text-white">{text.playerLoading}</p>}
      {url !== null && !failed && (
        // Cross-origin on purpose: the storage answers it with CORS, and the API's own policy would block a plain request.
        <video src={url} controls autoPlay playsInline crossOrigin="anonymous" aria-label={text.playerLabel} onError={onPlayError} className="max-h-[65dvh] w-full rounded-control bg-black object-contain" />
      )}
      {gone && <InlineError>{text.gone}</InlineError>}
      {failed && (
        <>
          <InlineError>{text.playerError}</InlineError>
          <div>
            <Button variant="secondary" onClick={retry}>
              {messages.common.retry}
            </Button>
          </div>
        </>
      )}
      <div className="flex justify-end">
        <Button variant="ghost" onClick={onClose}>
          {messages.common.close}
        </Button>
      </div>
    </div>
  );
};

type VideoPlayerDialogProps = {
  /** The video to watch; null keeps it closed. */
  videoId: string | null;
  onClose: () => void;
};

const VideoPlayerDialog = ({ videoId, onClose }: VideoPlayerDialogProps) => (
  <Dialog open={videoId !== null} onClose={onClose} title={text.playerTitle}>
    {videoId !== null && <PlayerBody key={videoId} videoId={videoId} onClose={onClose} />}
  </Dialog>
);

export { VideoPlayerDialog };
