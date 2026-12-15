import type { WorkoutLogDto } from '@app/shared';
import type { SessionLog } from '@/lib/workout/sessionDraft';
import { CaretDownIcon } from '@phosphor-icons/react/ssr';
import { Chip } from '@/components/ui/Chip';
import { useWeightUnit } from '@/components/workout/useWeightUnit';
import { messages } from '@/lib/messages/es-MX';
import { sessionTimes, setsLine } from '@/lib/workout/logDays';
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

const ExerciseLine = ({ exercise, result }: { exercise: RecordLog['exercises'][number]; result: Parameters<typeof exerciseOutcome>[0] }) => {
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
    </li>
  );
};

// One session of one day, read only: the title and the times, and each exercise with how it went.
const SessionRecord = ({ log, defaultOpen = false }: SessionRecordProps) => {
  const times = sessionTimes(log);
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
          />
        ))}
      </ul>
    </details>
  );
};

export { SessionRecord };
export type { RecordLog };
