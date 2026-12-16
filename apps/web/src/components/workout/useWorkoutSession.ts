'use client';

import { useRef, useState } from 'react';
import { ApiError, toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import {
  applySaved,
  exerciseFinished,
  sessionReducer,
  toSaveBody,
  type SaveWorkoutBody,
  type SessionAction,
  type SessionDraft,
  type SessionLog,
} from '@/lib/workout/sessionDraft';

const text = messages.workout.errors;

type Failure = { message: string; conflict: boolean };
// The dialog that shows what she did on one exercise.
type Finish = { exercise: number };

type Options = {
  initial: SessionDraft;
  log: SessionLog | null;
  /** Writes the log of this session; the answer is what the server kept. */
  save: (body: SaveWorkoutBody) => Promise<SessionLog>;
  /** The owner says what kind each set is; the patient's plan does. */
  withSetTypes: boolean;
};

/**
 * The day she is training. The draft lives in a ref as well as in state: a save started right after a tap must see
 * that tap, and React has not painted it yet. Saves go one after the other, because each one needs the version
 * of the one before.
 */
const useWorkoutSession = ({ initial, log, save: write, withSetTypes }: Options) => {
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState<SessionLog | null>(log);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [finish, setFinish] = useState<Finish | null>(null);
  const current = useRef(initial);
  const savedRef = useRef<SessionLog | null>(log);
  const dirty = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const replace = (next: SessionDraft) => {
    current.current = next;
    setDraft(next);
  };

  const save = (afterSave?: (log: SessionLog) => void): Promise<void> => {
      queue.current = queue.current.then(async () => {
        if (!dirty.current) return;
        // What she types while this goes out marks it dirty again.
        dirty.current = false;
        setSaving(true);
        try {
          const log = await write(toSaveBody(current.current, withSetTypes));
          replace(applySaved(current.current, log));
          savedRef.current = log;
          setSaved(log);
          setFailure(null);
          afterSave?.(log);
        } catch (error) {
          dirty.current = true;
          const conflict = error instanceof ApiError && error.status === 409;
          setFailure({ message: conflict ? text.conflict : toErrorMessage(error), conflict });
        } finally {
          setSaving(false);
        }
      });
      return queue.current;
  };

  const change = (action: SessionAction) => {
    const next = sessionReducer(current.current, action);
    if (next === current.current) return;
    dirty.current = true;
    replace(next);
  };

  /** Ticks or unticks a set, saves, and says whether that finished the exercise (and the day). */
  const toggle = (exercise: number, set: number): boolean => {
    const before = current.current.exercises[exercise];
    if (!before) return false;
    const ticking = !before.sets[set]?.done;
    change({ type: 'toggleDone', exercise, set });
    const after = current.current.exercises[exercise];
    const completes = ticking && !exerciseFinished(before) && after !== undefined && exerciseFinished(after);
    void save(() => {
      if (completes) setFinish({ exercise });
    });
    return ticking;
  };

  /** Saves what changed since the last save; does nothing when nothing did. */
  const commit = () => save();

  /** The log as the server keeps it, saving first when it has none yet or an exercise has no id: what a video hangs from. */
  const ensureSaved = async (): Promise<SessionLog | null> => {
    const ready = () => savedRef.current !== null && savedRef.current.id !== undefined && current.current.exercises.every((exercise) => exercise.id !== undefined);
    if (ready()) return savedRef.current;
    dirty.current = true;
    await save();
    return ready() ? savedRef.current : null;
  };

  return {
    draft,
    saved,
    saving,
    failure,
    finish,
    closeFinish: () => setFinish(null),
    change,
    toggle,
    commit,
    ensureSaved,
    retry: () => {
      dirty.current = true;
      return save();
    },
  };
};

export { useWorkoutSession };
export type { Finish };
