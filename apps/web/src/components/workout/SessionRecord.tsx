import type { WorkoutLogDto, WorkoutVideoDto } from '@app/shared';
import type { SessionLog } from '@/lib/workout/sessionDraft';
import { CaretDownIcon } from '@/components/icons/glyphs/CaretDownIcon';
import { PlayIcon } from '@/components/icons/glyphs/PlayIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { useWeightUnit } from '@/components/workout/useWeightUnit';
import { VideoPlayerDialog } from '@/components/workout/VideoPlayerDialog';
import { messages } from '@/lib/messages/es-MX';
import { sessionTimes, setsLine } from '@/lib/workout/logDays';
import { isAvailable, videoOfEntry } from '@/lib/workout/exerciseVideo';
import { exerciseOutcome } from '@/lib/workout/outcome';

const text = messages.records;
const TONES = { progressed: 'ok', same: 'neutral', regressed: 'warn', first: 'neutral' } as const;

// A session of either of them: the nutritionist's comments only exist in the patient's.
type RecordLog = SessionLog & Pick<WorkoutLogDto, 'id'>;

type SessionRecordProps = {
  log: RecordLog;
  /** Open when it is drawn. */
  defaultOpen?: boolean;
};

// What a set or an exercise says in words: her note and the comment of her nutritionist, if there is any.
const Remarks = ({ label, note, comment }: { label: string; note?: string | undefined; comment?: string | undefined }) => (
  <>
    {note ? (
      <p className="text-[0.8125rem] text-muted">
        <span className="font-semibold">{label}:</span> {note}
      </p>
    ) : null}
    {comment ? (
      <p className="text-[0.8125rem]">
        <span className="font-semibold">{text.coachComment}:</span> {comment}
      </p>
    ) : null}
  </>
);

// Read only: she can watch it while it lasts, and after that it says so. Recording and deleting are for Hoy.
const VideoLine = ({ video, onWatch }: { video: WorkoutVideoDto; onWatch: (videoId: string) => void }) =>
  isAvailable(video) ? (
    <div>
      <Button variant="secondary" onClick={() => onWatch(video.id)}>
        <PlayIcon weight="bold" size={18} aria-hidden="true" />
        {messages.workout.videos.watch}
      </Button>
    </div>
  ) : (
    <p className="text-[0.8125rem] text-muted">{messages.workout.videos.gone}</p>
  );

type ExerciseLineProps = {
  exercise: RecordLog['exercises'][number];
  result: Parameters<typeof exerciseOutcome>[0];
  video: WorkoutVideoDto | null;
  onWatch: (videoId: string) => void;
};

const ExerciseLine = ({ exercise, result, video, onWatch }: ExerciseLineProps) => {
  const outcome = exerciseOutcome(result);
  const { unit } = useWeightUnit();
  const line = setsLine(exercise, unit);
  return (
    <li className="flex flex-col gap-1 border-t border-border py-3 first:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{exercise.nameSnapshot}</span>
        {line !== '' && <Chip tone={TONES[outcome.kind]}>{outcome.chip}</Chip>}
      </div>
      <span className="text-[0.8125rem] text-muted">{line === '' ? text.noSets : line}</span>
      <Remarks label={text.exerciseNote} note={exercise.note} comment={exercise.coachComment} />
      {exercise.sets.map((set, index) => (
        <Remarks key={set.id} label={text.setNote(index + 1)} note={set.note} comment={set.coachComment} />
      ))}
      {video && <VideoLine video={video} onWatch={onWatch} />}
    </li>
  );
};

// One session of one day, read only: the title and the times, and each exercise with how it went.
const SessionRecord = ({ log, defaultOpen = false }: SessionRecordProps) => {
  const times = sessionTimes(log);
  const [watching, setWatching] = useState<string | null>(null);
  return (
    <details open={defaultOpen} className="group rounded-panel bg-surface px-[18px]">
      <summary className="flex cursor-pointer list-none items-center gap-3 py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{log.sessionTitle}</span>
          {times && <span className="text-[0.8125rem] text-muted">{times}</span>}
        </span>
        <CaretDownIcon weight="bold" size={16} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="pb-2">
        {log.exercises.map((exercise) => (
          <ExerciseLine
            key={exercise.id}
            exercise={exercise}
            result={log.summary.exercises.find((item) => item.entryId === exercise.id)?.result ?? null}
            video={videoOfEntry(log.videos ?? [], exercise.id)}
            onWatch={setWatching}
          />
        ))}
      </ul>
      <VideoPlayerDialog videoId={watching} onClose={() => setWatching(null)} />
    </details>
  );
};

export { SessionRecord };
export type { RecordLog };
