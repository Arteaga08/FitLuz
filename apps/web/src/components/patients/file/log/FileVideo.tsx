'use client';

import type { WorkoutVideoDto } from '@app/shared';
import { PlayIcon } from '@/components/icons/glyphs/PlayIcon';
import { VideoCameraIcon } from '@/components/icons/glyphs/VideoCameraIcon';
import { VideoCameraSlashIcon } from '@/components/icons/glyphs/VideoCameraSlashIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { VideoPlayerDialog } from '@/components/workout/VideoPlayerDialog';
import { patientVideosApi } from '@/lib/api/workoutVideos';
import { formatDayMonth } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { isAvailable } from '@/lib/workout/exerciseVideo';

const text = messages.fileLog.video;
const videos = messages.workout.videos;

type FileVideoProps = {
  patientId: string;
  exerciseName: string;
  video: WorkoutVideoDto;
};

// The video the patient recorded of one exercise: she watches it next to her comment.
const FileVideo = ({ patientId, exerciseName, video }: FileVideoProps) => {
  const [watching, setWatching] = useState(false);

  if (!isAvailable(video)) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted">
        <VideoCameraSlashIcon weight="bold" size={18} aria-hidden="true" className="shrink-0" />
        {videos.gone}
      </p>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-control bg-raised p-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong">
        <VideoCameraIcon weight="bold" size={22} aria-hidden="true" />
      </span>
      <p className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{text.name}</span>
        {video.expiresAt && <span className="text-[0.8125rem] text-muted">{videos.expiresOn(formatDayMonth(video.expiresAt))}</span>}
      </p>
      <Button onClick={() => setWatching(true)}>
        <PlayIcon weight="bold" size={18} aria-hidden="true" />
        {videos.watch}
      </Button>
      <VideoPlayerDialog
        videoId={watching ? video.id : null}
        onClose={() => setWatching(false)}
        readUrl={(videoId) => patientVideosApi.readUrl(patientId, videoId)}
        title={text.title(exerciseName)}
        loadingText={text.loading}
      />
    </div>
  );
};

export { FileVideo };
