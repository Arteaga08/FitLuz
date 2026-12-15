import type { PortalTraining } from '@app/shared';
import { messages } from '@/lib/messages/es-MX';

const text = messages.summary.encouragement;

/**
 * The note under the training block. It only shows when there is something to say: nothing progressed out of the
 * exercises that could be compared, or there is nothing to compare yet.
 */
const encouragement = ({ exercisesCompared, exercisesProgressed }: Pick<PortalTraining, 'exercisesCompared' | 'exercisesProgressed'>): string | null => {
  if (exercisesCompared === 0) return text.firstLogs;
  return exercisesProgressed === 0 ? text.stalled : null;
};

export { encouragement };
