import type { WorkoutExercise, WorkoutSet } from '@app/shared';
import { TextArea } from '@/components/ui/TextArea';
import { messages } from '@/lib/messages/es-MX';
import { COMMENT_MAX } from '@/lib/workout/fileComments';
import { setText } from '@/lib/workout/logDays';

const text = messages.fileLog;
const labels = messages.workout.setLabels;

type FileSetProps = {
  set: WorkoutSet;
  /** Position in the stored list: the number the patient sees too. */
  index: number;
  measure: WorkoutExercise['measure'];
  comment: string;
  onComment: (value: string) => void;
};

// A set the patient ticked, as she wrote it, and the box for the comment of the nutritionist.
const FileSet = ({ set, index, measure, comment, onComment }: FileSetProps) => {
  const result = [setText(set, measure, 'kg'), set.rir === undefined ? '' : `${messages.workout.columns.rir} ${set.rir}`]
    .filter(Boolean)
    .join(' · ');
  const label = set.type === 'working' ? text.set(index + 1) : `${text.set(index + 1)} · ${labels[set.type]}`;

  return (
    <li className="flex flex-col gap-2 border-t border-border py-3 first:border-t-0">
      <p>
        <span className="font-semibold">{label}</span>
        {result && <span className="text-muted"> · {result}</span>}
      </p>
      {set.note && (
        <p className="text-[0.8125rem] text-muted">
          <span className="font-semibold">{text.patientNote}:</span> {set.note}
        </p>
      )}
      <TextArea
        label={text.setComment(index + 1)}
        rows={2}
        maxLength={COMMENT_MAX}
        placeholder={text.placeholder}
        value={comment}
        onChange={(event) => onComment(event.target.value)}
      />
    </li>
  );
};

export { FileSet };
