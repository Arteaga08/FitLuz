import type { PortalTraining } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { messages } from '@/lib/messages/es-MX';
import { encouragement } from './encouragement';

const training = (compared: number, progressed: number): Pick<PortalTraining, 'exercisesCompared' | 'exercisesProgressed'> => ({
  exercisesCompared: compared,
  exercisesProgressed: progressed,
});

describe('encouragement', () => {
  it('cheers her up when exercises were compared and none progressed', () => {
    expect(encouragement(training(4, 0))).toBe(messages.summary.encouragement.stalled);
  });

  it('points to the first logs when nothing could be compared yet', () => {
    expect(encouragement(training(0, 0))).toBe(messages.summary.encouragement.firstLogs);
  });

  it('says nothing when at least one exercise progressed', () => {
    expect(encouragement(training(4, 1))).toBeNull();
    expect(encouragement(training(4, 4))).toBeNull();
  });
});
