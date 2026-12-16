'use client';

import type { WorkoutLogDto } from '@app/shared';
import { CaretDownIcon } from '@/components/icons/glyphs/CaretDownIcon';
import { VideoCameraIcon } from '@/components/icons/glyphs/VideoCameraIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { useToast } from '@/components/ui/ToastProvider';
import { ApiError, toErrorMessage } from '@/lib/api/client';
import { patientsApi } from '@/lib/api/patients';
import { messages } from '@/lib/messages/es-MX';
import { isAvailable, videoOfEntry } from '@/lib/workout/exerciseVideo';
import { commentsToSend, type CommentDrafts } from '@/lib/workout/fileComments';
import { sessionTimes } from '@/lib/workout/logDays';
import { FileExercise } from './FileExercise';

const text = messages.fileLog;

type FileSessionProps = {
  patientId: string;
  log: WorkoutLogDto;
  defaultOpen: boolean;
  /** The log as the server has it after a save, or fresh after a 409. */
  onChange: (log: WorkoutLogDto) => void;
  /** Loads the list again, for when someone else changed the log. */
  onStale: () => void;
};

// One session of the patient and the comments of her nutritionist on it: they go together, in one save.
const FileSession = ({ patientId, log, defaultOpen, onChange, onStale }: FileSessionProps) => {
  const notify = useToast();
  const [drafts, setDrafts] = useState<CommentDrafts>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const times = sessionTimes(log);
  const body = commentsToSend(log, drafts);
  const videoCount = log.videos.filter((video) => isAvailable(video)).length;

  const save = async () => {
    if (!body) return;
    setBusy(true);
    setFailure('');
    try {
      onChange(await patientsApi.commentWorkoutLog(patientId, log.id, body));
      setDrafts({});
      notify(text.saved);
    } catch (error) {
      setFailure(error instanceof ApiError ? toErrorMessage(error) : text.failed);
      // What she typed stays; the list is loaded again so the next save carries the new version.
      if (error instanceof ApiError && error.status === 409) onStale();
    } finally {
      setBusy(false);
    }
  };

  return (
    <details open={defaultOpen} className="group rounded-panel bg-surface px-[18px]">
      <summary className="flex cursor-pointer list-none items-center gap-3 py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{log.sessionTitle}</span>
          {times && <span className="text-[0.8125rem] text-muted">{times}</span>}
        </span>
        {videoCount > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-raised px-3 py-1 text-[0.8125rem] font-semibold">
            <VideoCameraIcon weight="bold" size={14} aria-hidden="true" />
            {text.video.count(videoCount)}
          </span>
        )}
        <CaretDownIcon weight="bold" size={16} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <ul>
        {log.exercises.map((exercise, index) => (
          <FileExercise
            key={exercise.id}
            patientId={patientId}
            exercise={exercise}
            video={videoOfEntry(log.videos, exercise.id)}
            index={index}
            result={log.summary.exercises.find((item) => item.entryId === exercise.id)?.result ?? null}
            drafts={drafts}
            onComment={(key, value) => setDrafts((current) => ({ ...current, [key]: value }))}
          />
        ))}
      </ul>
      <div className="flex flex-col items-end gap-2 pb-4">
        {failure && <InlineError>{failure}</InlineError>}
        <Button disabled={!body} loading={busy} loadingText={text.saving} onClick={save}>
          {text.save}
        </Button>
      </div>
    </details>
  );
};

export { FileSession };
