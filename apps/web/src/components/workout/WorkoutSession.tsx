'use client';

import type { RoutineSession, WorkoutLogDto } from '@app/shared';
import { FlagCheckeredIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { InlineError } from '@/components/ui/InlineError';
import { formatCalendarWeekday } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { restFor } from '@/lib/workout/restTimer';
import { anyDone, buildDraft, incompleteCount, sessionComplete } from '@/lib/workout/sessionDraft';
import { ExerciseCard } from './ExerciseCard';
import { RestTimer } from './RestTimer';
import { SessionDoneDialog } from './SessionDoneDialog';
import { SessionStart } from './SessionStart';
import { SetDoneDialog } from './SetDoneDialog';
import { useRestTimer } from './useRestTimer';
import { useStopwatch } from './useStopwatch';
import { useWorkoutSession } from './useWorkoutSession';

const text = messages.workout;
const today = messages.today;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

type WorkoutSessionProps = {
  /** The day she is training, which is today (YYYY-MM-DD). */
  date: string;
  /** The day of the plan whose routine this is. */
  sessionDay: string;
  session: RoutineSession | null;
  /** The log of the day, if it was saved with this same session. */
  log: WorkoutLogDto | null;
  /** Version of the log of the day when it belongs to another session; see buildDraft. */
  version: number;
  /** Only given when the week has another session to choose. Choosing replaces what was logged today. */
  onChangeSession?: (() => void) | undefined;
  onReload: () => void;
};

// The day, and the window where she trains. It stays mounted while the window is closed, so nothing she did is lost.
// Mount it again (key) to start from another session or from what the server has.
const WorkoutSession = ({ date, sessionDay, session, log, version, onChangeSession, onReload }: WorkoutSessionProps) => {
  const [initial] = useState(() => buildDraft({ sessionDay, session, log, version }));
  const work = useWorkoutSession({ date, initial, log });
  const timer = useRestTimer();
  const stopwatch = useStopwatch();
  const [training, setTraining] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [detail, setDetail] = useState<number | null>(null);
  const { draft } = work;
  const started = anyDone(draft);
  // Finishing asks for every set done with its numbers; the card of the day then offers the statistics.
  const complete = sessionComplete(draft);
  const missing = incompleteCount(draft);
  const progressOf = (index: number) => {
    const id = draft.exercises[index]?.id;
    return id === undefined ? undefined : work.saved?.summary.exercises.find((entry) => entry.entryId === id);
  };
  // What the dialog shows: after a tap, the exercise that was just finished; after "Ver detalle", the one asked for.
  const shown = detail ?? work.finish?.exercise ?? null;
  const closeExercise = () => {
    setDetail(null);
    work.closeFinish();
  };
  // Closing the window is not finishing: what she typed is saved and the day stays open.
  const leave = () => {
    void work.commit();
    setTraining(false);
  };
  const finishTraining = async () => {
    await work.commit();
    setSummaryOpen(true);
  };

  const failure = work.failure && (
    <div className="flex flex-col items-start gap-2">
      <InlineError>{work.failure.message}</InlineError>
      <Button variant="secondary" onClick={work.failure.conflict ? onReload : () => void work.retry()}>
        {work.failure.conflict ? text.errors.reload : messages.common.retry}
      </Button>
    </div>
  );

  return (
    <div className="flex flex-col gap-3.5">
      <header>
        <h1 className="font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">
          {today.title}
          {draft.title && ` · ${draft.title}`}
        </h1>
        <p className="mt-1 text-muted">{capitalize(formatCalendarWeekday(date))}</p>
        {draft.sessionDay !== date && (
          <p className="text-muted">{today.sessionOf(formatCalendarWeekday(draft.sessionDay))}</p>
        )}
        {onChangeSession && (
          <Button variant="secondary" className="mt-2" onClick={onChangeSession}>
            {today.change}
          </Button>
        )}
      </header>

      {!training && failure}
      <SessionStart
        exercises={draft.exercises}
        started={started}
        finished={complete}
        onStart={() => setTraining(true)}
        onStats={() => setSummaryOpen(true)}
      />

      <Dialog open={training} onClose={() => setTraining(false)} onLeave={leave} keepOnBackdrop tall title={`${today.title}${draft.title ? ` · ${draft.title}` : ''}`}>
        <div className="flex flex-col gap-3.5">
          {failure}
          {draft.exercises.map((exercise, index) => (
            <ExerciseCard
              // Index, not id: the ids arrive with the first save and a new key would remount what she is typing in.
              key={index}
              exercise={exercise}
              index={index}
              stopwatch={stopwatch}
              progress={progressOf(index)}
              onField={(set, field, value) => work.change({ type: 'setField', exercise: index, set, field, value })}
              onDuration={(set, seconds) => work.change({ type: 'setDuration', exercise: index, set, seconds })}
              onToggleDone={(set) => {
                // The ✓ ends the stopwatch of that set and keeps what it read as the time of the set.
                if (stopwatch.active?.exercise === index && stopwatch.active.set === set) {
                  work.change({ type: 'setDuration', exercise: index, set, seconds: stopwatch.stop() });
                }
                if (work.toggle(index, set)) timer.start(restFor(exercise.rest));
              }}
              onSetNote={(set, note) => work.change({ type: 'setSetNote', exercise: index, set, note })}
              onExerciseNote={(note) => work.change({ type: 'setExerciseNote', exercise: index, note })}
              onAddSet={() => work.change({ type: 'addSet', exercise: index })}
              onRemoveSet={() => work.change({ type: 'removeExtraSet', exercise: index })}
              onCommit={() => void work.commit()}
              onDetail={() => setDetail(index)}
            />
          ))}
          <Button onClick={() => void finishTraining()} disabled={!complete} loading={work.saving} className="w-full">
            <FlagCheckeredIcon weight="bold" size={18} aria-hidden="true" />
            {text.summary.finish}
          </Button>
          {!complete && <p className="text-center text-[0.8125rem] text-muted">{text.summary.missing(missing)}</p>}
          <RestTimer timer={timer} />
        </div>
      </Dialog>

      <SetDoneDialog
        exercise={shown === null ? null : (draft.exercises[shown] ?? null)}
        progress={shown === null ? undefined : progressOf(shown)}
        day={date}
        onClose={closeExercise}
      />
      <SessionDoneDialog
        log={work.saved}
        open={summaryOpen}
        onClose={() => {
          setSummaryOpen(false);
          setTraining(false);
        }}
      />
    </div>
  );
};

export { WorkoutSession };
