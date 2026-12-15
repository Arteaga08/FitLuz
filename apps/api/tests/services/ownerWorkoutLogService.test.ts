import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { OwnerWorkoutLog } from '../../src/models/OwnerWorkoutLog';
import { createOwnerWorkoutLogCodec } from '../../src/services/ownerWorkoutLogCodec';
import { createOwnerWorkoutLogService } from '../../src/services/ownerWorkoutLogService';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('owner_workout_log_service_test');

const USER = new Types.ObjectId().toString();
const ROUTINE = new Types.ObjectId().toString();
const PRESS = new Types.ObjectId().toString();
const DAY = '2026-12-09';

const routine = {
  id: ROUTINE,
  name: 'Empuje',
  exercises: [
    {
      exerciseId: PRESS,
      nameSnapshot: 'Press inclinado',
      categoryNameSnapshot: 'Pecho',
      equipmentNameSnapshot: 'Barra',
      measure: 'reps_weight' as const,
      series: [{ type: 'working' as const, reps: '10', load: '', durationSeconds: null }],
      rest: 90,
      notes: '',
    },
  ],
};

const build = (onRoutineRead: () => Promise<unknown> = async () => undefined) =>
  createOwnerWorkoutLogService({
    codec: createOwnerWorkoutLogCodec({
      cipher: createFieldCipher('fixture-key-0123456789-abcdefghij-0123456789-xyz', 'clinical'),
      logger: { error: vi.fn() },
    }),
    routines: {
      findForLog: async () => {
        await onRoutineRead();
        return routine;
      },
    },
    exercises: { snapshotsByIds: async () => new Map() },
    now: () => new Date('2026-12-09T18:00:00.000Z'),
  });

const input = (version: number) => ({ version, exercises: [{ exerciseId: PRESS, sets: [{ reps: 10, weightKg: 40, done: true }] }] });

describe('ownerWorkoutLogService.save: the version lock', () => {
  it('refuses to write over a save that landed after the log was read', async () => {
    await build().save(USER, ROUTINE, DAY, input(0));
    // Another writer moves the version between the read of the log and the write of this one.
    const slow = build(() => OwnerWorkoutLog.updateOne({ userId: USER }, { $inc: { version: 1 } }).exec());
    await expect(slow.save(USER, ROUTINE, DAY, input(1))).rejects.toMatchObject({ statusCode: 409 });
    expect((await OwnerWorkoutLog.findOne({ userId: USER }).lean())!.version).toBe(2);
  });
});
