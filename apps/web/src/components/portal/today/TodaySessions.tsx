import type { ResolvedDay, WorkoutLogDto } from '@app/shared';
import { CheckCircleIcon } from '@/components/icons/glyphs/CheckCircleIcon';
import { Button } from '@/components/ui/Button';
import { formatCalendarWeekday } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { anyDone, buildDraft, sessionComplete } from '@/lib/workout/sessionDraft';

const text = messages.today;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

type TodaySessionsProps = {
  /** The sessions of today, in the order they were started; the planned one that has no log yet goes last. */
  cards: { sessionDay: string; log: WorkoutLogDto | null }[];
  /** The days of the week, to read the plan of each session. */
  days: ResolvedDay[];
  today: string;
  onOpen: (sessionDay: string) => void;
  /** Only given when the week has a session that is not on Hoy yet. */
  onAdd?: (() => void) | undefined;
};

// One card per session of today: what it is, how far she got, and the way back into it.
const TodaySessions = ({ cards, days, today, onOpen, onAdd }: TodaySessionsProps) => (
  <div className="flex flex-col gap-3">
    <h1 className="font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{text.title}</h1>
    <ul className="flex flex-col gap-3">
      {cards.map(({ sessionDay, log }) => {
        const session = days.find((day) => day.date === sessionDay)?.session ?? null;
        const draft = buildDraft({ sessionDay, session, log });
        const sets = draft.exercises.flatMap((exercise) => exercise.sets);
        const finished = sessionComplete(draft);
        const started = anyDone(draft);
        return (
          <li key={sessionDay} className="flex flex-col gap-2 rounded-panel bg-surface p-[18px]">
            <span className="font-semibold">{draft.title}</span>
            <span className="text-[0.8125rem] text-muted">
              {sessionDay === today ? text.todayPrefix : capitalize(formatCalendarWeekday(sessionDay))}
              {' · '}
              {text.card.progress(sets.filter((set) => set.done).length, sets.length)}
            </span>
            {finished && (
              <p className="inline-flex items-center gap-2 font-semibold text-success">
                <CheckCircleIcon weight="bold" size={20} aria-hidden="true" />
                {text.finished}
              </p>
            )}
            <Button variant={finished ? 'secondary' : 'primary'} className="w-full" onClick={() => onOpen(sessionDay)}>
              {finished ? text.card.review : started ? text.card.resume : text.card.start}
            </Button>
          </li>
        );
      })}
    </ul>
    {onAdd && (
      <Button variant="secondary" className="w-full" onClick={onAdd}>
        {text.addAnother}
      </Button>
    )}
  </div>
);

export { TodaySessions };
