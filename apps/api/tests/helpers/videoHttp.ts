import { Types } from 'mongoose';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { createVideoKey } from '../../src/integrations/videoStorage/videoStoragePort';
import { createStubVideoStorage } from '../../src/integrations/videoStorage/stubVideoStorage';
import type { StubVideoStorage } from '../../src/integrations/videoStorage/stubVideoStorage';
import { WorkoutLog } from '../../src/models/WorkoutLog';
import { WorkoutVideo } from '../../src/models/WorkoutVideo';
import { createApiRouter } from '../../src/routes';
import { createWorkoutLogCodec } from '../../src/services/workoutLogCodec';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { createTestUser } from './authFixtures';
import { accessCookie } from './patientFixtures';
import { createTestEnv } from './testEnv';

// The app wired to a stub storage the test can read: what a confirm sees is what the test put in the fake bucket.
const buildVideoApp = async (overrides: Record<string, string> = {}) => {
  const env = createTestEnv(overrides);
  const logger = createLogger(env);
  const storage = createStubVideoStorage();
  const app = buildApp({ env, logger, isDbReady: () => true, apiRouter: createApiRouter({ env, logger, videoStorage: storage }) });
  return { env, app, storage, owner: accessCookie(env, await createTestUser()) };
};
type VideoContext = Awaited<ReturnType<typeof buildVideoApp>>;

const ENTRY_A = 'a'.repeat(16);
const ENTRY_B = 'b'.repeat(16);
const EXERCISE = 'c'.repeat(24);

const MP4_BYTES = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(12)]);
const WEBM_BYTES = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(28)]);

const entry = (id: string) => ({
  id,
  exerciseId: EXERCISE,
  nameSnapshot: 'Sentadilla',
  measure: 'reps_weight' as const,
  sets: [{ id: id.replace(/./, 'd'), type: 'working' as const, extra: false, done: true, reps: 10, weightKg: 40 }],
});

// A log written straight to the database, with the given dates and entries.
const seedVideoLog = async (
  ctx: VideoContext,
  patientId: string,
  date: string,
  entryIds: string[] = [ENTRY_A, ENTRY_B],
): Promise<string> => {
  const codec = createWorkoutLogCodec({ cipher: createFieldCipher(ctx.env.encryptionKey, 'clinical'), logger: { error: () => undefined } });
  const _id = new Types.ObjectId();
  const day = new Date(date);
  await WorkoutLog.create({
    _id,
    patientId,
    planId: new Types.ObjectId(),
    date: day,
    sessionDay: day,
    version: 1,
    data: codec.encrypt(_id.toString(), { sessionTitle: 'Pierna A', exercises: entryIds.map(entry) }),
  });
  return _id.toString();
};

const seedVideo = (patientId: string, logId: string, overrides: Record<string, unknown> = {}) =>
  WorkoutVideo.create({
    patientId,
    logId,
    entryId: ENTRY_A,
    key: createVideoKey(),
    contentType: 'video/mp4',
    sizeBytes: MP4_BYTES.length,
    ...overrides,
  });

export { ENTRY_A, ENTRY_B, EXERCISE, MP4_BYTES, WEBM_BYTES, buildVideoApp, seedVideo, seedVideoLog };
export type { VideoContext };
export type { StubVideoStorage };
