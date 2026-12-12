import type { ExerciseResult, SetChange } from '@app/shared';
import { messages } from '@/lib/messages/es-MX';

type OutcomeKind = 'progressed' | 'same' | 'regressed' | 'first';
type Outcome = { kind: OutcomeKind; chip: string; headline: string };

const text = messages.workout;

const KIND_OF: Record<ExerciseResult, OutcomeKind> = { progressed: 'progressed', same: 'same', regressed: 'regressed' };

/** The server compares each exercise with the last time it was done; null means there is no such time. */
const exerciseOutcome = (result: ExerciseResult | null): Outcome => {
  const kind = result === null ? 'first' : KIND_OF[result];
  return { kind, ...text.outcome[kind] };
};

type SetChangeView = { tone: 'up' | 'same' | 'down' | 'extra' | 'none'; label: string };

const setChangeView = (change: SetChange | null): SetChangeView => {
  if (change === null) return { tone: 'none', label: text.change.none };
  return { tone: change, label: text.change[change] };
};

export { exerciseOutcome, setChangeView };
export type { Outcome, OutcomeKind, SetChangeView };
