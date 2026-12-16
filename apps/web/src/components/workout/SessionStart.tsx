import { ChartBarIcon } from '@/components/icons/glyphs/ChartBarIcon';
import { CheckCircleIcon } from '@/components/icons/glyphs/CheckCircleIcon';
import { PlayIcon } from '@/components/icons/glyphs/PlayIcon';
import { Button } from '@/components/ui/Button';
import { messages } from '@/lib/messages/es-MX';
import { planLine, type ExerciseDraft } from '@/lib/workout/sessionDraft';

const text = messages.today;

type SessionStartProps = {
  exercises: ExerciseDraft[];
  /** Something is ticked: the day is under way. */
  started: boolean;
  /** Every set is done with its numbers: the day is finished. */
  finished: boolean;
  onStart: () => void;
  onStats: () => void;
};

// What the day asks for, before she opens the training window; once it is finished, how to see the statistics.
const SessionStart = ({ exercises, started, finished, onStart, onStats }: SessionStartProps) => (
  <section aria-label={text.exercises} className="flex flex-col gap-3 rounded-panel bg-surface p-[18px]">
    {finished && (
      <p className="inline-flex items-center gap-2 font-semibold text-success">
        <CheckCircleIcon weight="bold" size={20} aria-hidden="true" />
        {text.finished}
      </p>
    )}
    <ul className="flex flex-col gap-2.5">
      {exercises.map((exercise, index) => (
        <li key={index} className="flex flex-col">
          <span className="font-semibold">{exercise.name}</span>
          <span className="text-[0.8125rem] text-muted">{planLine(exercise)}</span>
        </li>
      ))}
    </ul>
    {finished ? (
      <>
        <Button onClick={onStats} className="w-full">
          <ChartBarIcon weight="bold" size={18} aria-hidden="true" />
          {text.stats}
        </Button>
        <Button variant="secondary" onClick={onStart} className="w-full">
          {text.review}
        </Button>
      </>
    ) : (
      <Button onClick={onStart} className="w-full">
        <PlayIcon weight="bold" size={18} aria-hidden="true" />
        {started ? text.resume : text.start}
      </Button>
    )}
  </section>
);

export { SessionStart };
