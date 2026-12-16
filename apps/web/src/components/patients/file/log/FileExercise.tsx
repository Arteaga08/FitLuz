import type { WorkoutExercise, WorkoutVideoDto } from '@app/shared';
import { Chip } from '@/components/ui/Chip';
import { TextArea } from '@/components/ui/TextArea';
import { messages } from '@/lib/messages/es-MX';
import { commentValue, COMMENT_MAX, exerciseKey, setKey, type CommentDrafts } from '@/lib/workout/fileComments';
import { setsLine } from '@/lib/workout/logDays';
import { exerciseOutcome } from '@/lib/workout/outcome';
import { FileSet } from './FileSet';
import { FileVideo } from './FileVideo';

const text = messages.fileLog;
const TONES = {
  progressed: 'ok',
  same: 'neutral',
  regressed: 'warn',
  first: 'neutral',
} as const;

type FileExerciseProps = {
  patientId: string;
  /** The video of this exercise, ready or already gone. */
  video: WorkoutVideoDto | null;
  exercise: WorkoutExercise;
  index: number;
  result: Parameters<typeof exerciseOutcome>[0];
  drafts: CommentDrafts;
  onComment: (key: string, value: string) => void;
};

const FileExercise = ({ patientId, video, exercise, index, result, drafts, onComment }: FileExerciseProps) => {
  const outcome = exerciseOutcome(result);
  const line = setsLine(exercise);
  const key = exerciseKey(index);

  return (
    <li className="flex flex-col gap-3 border-t border-border py-4 first:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{exercise.nameSnapshot}</span>
        {line !== '' && <Chip tone={TONES[outcome.kind]}>{outcome.chip}</Chip>}
      </div>
      {line === '' && <span className="text-[0.8125rem] text-muted">{text.noSets}</span>}
      {exercise.note && (
        <p className="text-[0.8125rem] text-muted">
          <span className="font-semibold">{text.patientNote}:</span> {exercise.note}
        </p>
      )}
      <ul>
        {exercise.sets.map((set, setIndex) =>
          set.done ? (
            <FileSet
              key={set.id}
              set={set}
              index={setIndex}
              measure={exercise.measure}
              comment={commentValue(drafts, setKey(index, setIndex), set.coachComment)}
              onComment={(value) => onComment(setKey(index, setIndex), value)}
            />
          ) : null,
        )}
      </ul>
      {video && <FileVideo patientId={patientId} exerciseName={exercise.nameSnapshot} video={video} />}
      <TextArea
        label={text.exerciseComment}
        rows={2}
        maxLength={COMMENT_MAX}
        placeholder={text.placeholder}
        value={commentValue(drafts, key, exercise.coachComment)}
        onChange={(event) => onComment(key, event.target.value)}
      />
    </li>
  );
};

export { FileExercise };
