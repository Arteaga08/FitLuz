'use client';

import type { RoutineSession } from '@app/shared';
import { FlagCheckeredIcon } from '@/components/icons/glyphs/FlagCheckeredIcon';
import { ListChecksIcon } from '@/components/icons/glyphs/ListChecksIcon';
import { useEffect, useState, type ReactNode } from 'react';
import { ExercisePicker } from '@/components/plans/ExercisePicker';
import { WideButton } from '@/components/plans/WideButton';
import { Button } from '@/components/ui/Button';
import { preloadWhenIdle } from '@/components/ui/deferred';
import { Dialog } from '@/components/ui/Dialog';
import { InlineError } from '@/components/ui/InlineError';
import { formatCalendarWeekday } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { IDLE, videoOfEntry } from '@/lib/workout/exerciseVideo';
import { restFor } from '@/lib/workout/restTimer';
import { anyDone, buildDraft, canRemoveExercise, missingCells, sessionComplete, setLabels, type SaveWorkoutBody, type SessionLog } from '@/lib/workout/sessionDraft';
import { videoUrl } from '@/lib/workout/workoutWhatsApp';
import { patientCapabilities, type SessionCapabilities } from './capabilities';
import { ExerciseCard } from './ExerciseCard';
import { ExerciseVideo } from './ExerciseVideo';
import { RestTimer } from './RestTimer';
import { SessionDoneDialog } from './SessionDoneDialog';
import { SessionStart } from './SessionStart';
import { SetDoneDialog } from './SetDoneDialog';
import { useExerciseVideos } from './useExerciseVideos';
import { useRestTimer } from './useRestTimer';
import { useStopwatch } from './useStopwatch';
import { useWeightUnit } from './useWeightUnit';
import { useWorkoutSession } from './useWorkoutSession';
import { preloadVideoPlayer, VideoPlayerDialog } from './VideoPlayerDialog';
import { preloadVideoRecorder, VideoRecorder } from './VideoRecorder';
import { buttonClasses } from '@/components/ui/Button';
import { WhatsappLogoIcon } from '@/components/icons/glyphs/WhatsappLogoIcon';

const text = messages.workout;
const today = messages.today;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

type WorkoutSessionProps = {
  /** The day she is training, which is today (YYYY-MM-DD). */
  date: string;
  /** The day of the plan whose routine this is. */
  sessionDay: string;
  session: RoutineSession | null;
  /** The log of this session of the day, if it was saved. */
  log: SessionLog | null;
  /** Writes the log of this session; the answer is what the server kept. */
  save: (body: SaveWorkoutBody) => Promise<SessionLog>;
  capabilities?: SessionCapabilities;
  /** The title of the screen, when it is not "Hoy · " and the title of the session. */
  heading?: string | undefined;
  /** Next to the title, like the way to edit the routine. */
  headerExtra?: ReactNode;
  /** Only given when there is something else on Hoy to go to: another session, or one to add. */
  onBack?: (() => void) | undefined;
  onReload: () => void;
};

// The day, and the window where she trains. It stays mounted while the window is closed, so nothing she did is lost.
// Mount it again (key) to start from another session or from what the server has.
const WorkoutSession = ({ date, sessionDay, session, log, save, capabilities = patientCapabilities, heading, headerExtra, onBack, onReload }: WorkoutSessionProps) => {
  const [initial] = useState(() => buildDraft({ sessionDay, session, log }));
  const work = useWorkoutSession({ initial, log, save, withSetTypes: capabilities.setTypes });
  const timer = useRestTimer();
  const stopwatch = useStopwatch();
  const exerciseVideos = useExerciseVideos({ initial: log?.videos ?? [], ensureSaved: work.ensureSaved });
  // The exercise being recorded, and the video being watched.
  const [recording, setRecording] = useState<number | null>(null);
  const [watching, setWatching] = useState<string | null>(null);
  const weightUnit = useWeightUnit();
  const [training, setTraining] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [detail, setDetail] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const { draft } = work;
  useEffect(() => preloadWhenIdle(preloadVideoRecorder, preloadVideoPlayer), []);
  const started = anyDone(draft);
  // The card of the day offers the statistics once every set is done with its numbers; finishing can be done before.
  const complete = sessionComplete(draft);
  const missing = missingCells(draft);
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
    setReviewing(false);
    setSummaryOpen(true);
  };
  // One line per set with something missing: the exercise, the set, and the cells to fill.
  const missingLines = missing.map(({ exercise, set, parts }) => {
    const owner = draft.exercises[exercise];
    const label = owner ? (setLabels(owner)[set] ?? '') : '';
    const where = /^\d+$/.test(label) ? text.setName(label) : label;
    return text.summary.missingSet(owner?.name ?? '', where, parts.map((part) => text.summary.parts[part]).join(', '));
  });

  const Title = heading === undefined ? 'h1' : 'h2';
  const title = heading ?? `${today.title}${draft.title ? ` · ${draft.title}` : ''}`;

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
        {/* The owner's page already has its h1 in the header. */}
        <Title className="font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{title}</Title>
        <p className="mt-1 text-muted">{capitalize(formatCalendarWeekday(date))}</p>
        {heading === undefined && draft.sessionDay !== date && (
          <p className="text-muted">{today.sessionOf(formatCalendarWeekday(draft.sessionDay))}</p>
        )}
        {(onBack || headerExtra) && (
          <div className="mt-2 flex flex-wrap gap-2">
            {onBack && (
              <Button variant="secondary" onClick={onBack}>
                {heading === undefined ? today.back : text.backToRoutines}
              </Button>
            )}
            {headerExtra}
          </div>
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

      <Dialog open={training} onClose={() => setTraining(false)} onLeave={leave} keepOnBackdrop tall title={title}>
        <div className="flex flex-col gap-3.5">
          {failure}
          {draft.exercises.map((exercise, index) => (
            <ExerciseCard
              // Index, not id: the ids arrive with the first save and a new key would remount what she is typing in.
              key={index}
              exercise={exercise}
              index={index}
              stopwatch={stopwatch}
              unit={weightUnit.unit}
              onToggleUnit={weightUnit.toggle}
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
              onAddSet={(setType) => work.change({ type: 'addSet', exercise: index, ...(setType ? { setType } : {}) })}
              onRemoveSet={() => work.change({ type: 'removeExtraSet', exercise: index })}
              setTypes={capabilities.setTypes}
              onRemoveExercise={
                // Not while a save is on its way: its answer is matched to the exercises by position.
                canRemoveExercise(draft, index) && !work.saving
                  ? () => {
                      work.change({ type: 'removeExercise', exercise: index });
                      void work.commit();
                    }
                  : undefined
              }
              onCommit={() => void work.commit()}
              onDetail={() => setDetail(index)}
              video={
                capabilities.video ? (
                  <ExerciseVideo
                    video={videoOfEntry(exerciseVideos.videos, exercise.id)}
                    upload={exerciseVideos.uploads[index] ?? IDLE}
                    whatsappHref={videoUrl(exercise.name, date)}
                    onRecord={() => setRecording(index)}
                    onCancel={() => exerciseVideos.cancel(index)}
                    onRetry={() => exerciseVideos.retry(index)}
                    onPlay={setWatching}
                    onRemove={exerciseVideos.remove}
                  />
                ) : undefined
              }
            />
          ))}
          {capabilities.extraExercises && (
            <WideButton outlined onClick={() => setPicking(true)}>
              {text.addExercise}
            </WideButton>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="secondary" onClick={() => setReviewing(true)} aria-expanded={reviewing} className="w-full">
              <ListChecksIcon weight="bold" size={18} aria-hidden="true" />
              {text.summary.review}
            </Button>
            <Button onClick={() => void finishTraining()} disabled={!started} loading={work.saving} className="w-full">
              <FlagCheckeredIcon weight="bold" size={18} aria-hidden="true" />
              {text.summary.finish}
            </Button>
          </div>
          {reviewing && (
            <div role="status" aria-label={text.summary.review} className="rounded-control bg-raised px-3.5 py-3 text-[0.9375rem]">
              {missingLines.length === 0 ? (
                <p className="font-semibold text-success">{text.summary.allSet}</p>
              ) : (
                <>
                  <p className="font-semibold">{text.summary.missingTitle(missingLines.length)}</p>
                  <ul className="mt-1.5 list-disc pl-5">
                    {missingLines.map((line, index) => (
                      <li key={index}>{line}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
          <RestTimer timer={timer} />
        </div>
      </Dialog>

      <Dialog open={picking} onClose={() => setPicking(false)} title={text.addExercise} tall>
        <ExercisePicker
          onPick={(exercise) => {
            work.change({ type: 'addExercise', added: { exerciseId: exercise.id, name: exercise.name, measure: exercise.measure } });
            setPicking(false);
            void work.commit();
          }}
        />
      </Dialog>
      <SetDoneDialog
        exercise={shown === null ? null : (draft.exercises[shown] ?? null)}
        progress={shown === null ? undefined : progressOf(shown)}
        unit={weightUnit.unit}
        onClose={closeExercise}
      />
      <VideoRecorder
        open={recording !== null}
        onClose={() => setRecording(null)}
        onUse={(video) => {
          if (recording !== null) exerciseVideos.upload(recording, video);
          setRecording(null);
        }}
        fallback={
          recording === null ? null : (
            <div className="flex flex-col items-start gap-2">
              <p className="text-[0.8125rem] text-muted">{text.videos.cameraFallback}</p>
              <a href={videoUrl(draft.exercises[recording]?.name ?? '', date)} target="_blank" rel="noopener noreferrer" className={buttonClasses('secondary')}>
                <WhatsappLogoIcon weight="bold" size={18} aria-hidden="true" />
                {text.videos.whatsapp}
              </a>
            </div>
          )
        }
      />
      <VideoPlayerDialog videoId={watching} onClose={() => setWatching(null)} />
      <SessionDoneDialog
        log={work.saved}
        open={summaryOpen}
        unit={weightUnit.unit}
        onClose={() => {
          setSummaryOpen(false);
          setTraining(false);
        }}
      />
    </div>
  );
};

export { WorkoutSession };
