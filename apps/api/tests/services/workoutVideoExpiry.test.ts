import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { createStubVideoStorage } from '../../src/integrations/videoStorage/stubVideoStorage';
import { AuditLog } from '../../src/models/AuditLog';
import { Patient } from '../../src/models/Patient';
import { WorkoutVideo } from '../../src/models/WorkoutVideo';
import { createPatientService } from '../../src/services/patientService';
import { createWorkoutVideoExpiry } from '../../src/services/workoutVideoExpiry';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { TEST_ACTOR, buildPatientInput, createSilentLogger, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { MP4_BYTES, seedVideo } from '../helpers/videoHttp';

useTestDatabase('workout_video_expiry_test');

const HOUR_MS = 60 * 60 * 1000;
const NOW = new Date('2026-12-20T12:00:00Z');

const setup = () => {
  const storage = createStubVideoStorage();
  const logger = { warn: vi.fn() };
  const expiry = createWorkoutVideoExpiry({ storage, audit: createTestAudit(), logger });
  return { storage, logger, expiry };
};

// A ready video whose object is in the bucket.
const seedReady = async (storage: ReturnType<typeof setup>['storage'], patientId: string, expiresAt: Date) => {
  const video = await seedVideo(patientId, new Types.ObjectId().toString(), {
    status: 'ready',
    readyAt: new Date(expiresAt.getTime() - 14 * 24 * HOUR_MS),
    expiresAt,
  });
  storage.bucket.put(video.key, MP4_BYTES, 'video/mp4');
  return video;
};

describe('the hourly expiry tick', () => {
  it('expires the ready videos past their day, keeps the record and deletes the object', async () => {
    const { storage, expiry } = setup();
    const patientId = new Types.ObjectId().toString();
    const due = await seedReady(storage, patientId, new Date(NOW.getTime() - HOUR_MS));
    const alive = await seedReady(storage, patientId, new Date(NOW.getTime() + HOUR_MS));

    expect(await expiry.runTick(NOW)).toEqual({ expired: 1, discarded: 0 });

    expect((await WorkoutVideo.findById(due._id).lean())?.status).toBe('expired');
    expect((await WorkoutVideo.findById(alive._id).lean())?.status).toBe('ready');
    expect(storage.bucket.keys()).toEqual([alive.key]);
  });

  it('discards pending uploads older than an hour, object and record, and leaves the recent ones', async () => {
    const { storage, expiry } = setup();
    const patientId = new Types.ObjectId().toString();
    const logId = new Types.ObjectId().toString();
    const stale = await seedVideo(patientId, logId, { createdAt: new Date(NOW.getTime() - 61 * 60 * 1000) });
    const fresh = await seedVideo(patientId, logId, { createdAt: new Date(NOW.getTime() - 59 * 60 * 1000) });
    storage.bucket.put(stale.key, MP4_BYTES, 'video/mp4');

    expect(await expiry.runTick(NOW)).toEqual({ expired: 0, discarded: 1 });

    expect(await WorkoutVideo.findById(stale._id)).toBeNull();
    expect(await WorkoutVideo.findById(fresh._id)).not.toBeNull();
    expect(storage.bucket.keys()).toEqual([]);
  });

  it('audits only the count, with no key, patient or video id', async () => {
    const { storage, expiry } = setup();
    const video = await seedReady(storage, new Types.ObjectId().toString(), new Date(NOW.getTime() - 1));
    await expiry.runTick(NOW);

    const entries = await AuditLog.find({ action: 'workout_video.expired' }).lean();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ actorType: 'system', module: 'workouts', after: { count: 1 } });
    expect(JSON.stringify(entries[0])).not.toContain(video.key);
    expect(JSON.stringify(entries[0])).not.toContain(video.id);
  });

  it('writes no audit entry when nothing is due', async () => {
    const { expiry } = setup();
    expect(await expiry.runTick(NOW)).toEqual({ expired: 0, discarded: 0 });
    expect(await AuditLog.countDocuments({ action: 'workout_video.expired' })).toBe(0);
  });

  it('keeps a video ready when the bucket fails, so the next tick tries again', async () => {
    const { storage, logger, expiry } = setup();
    const video = await seedReady(storage, new Types.ObjectId().toString(), new Date(NOW.getTime() - 1));
    const remove = vi.spyOn(storage, 'remove').mockRejectedValueOnce(new Error('R2 down'));

    expect(await expiry.runTick(NOW)).toEqual({ expired: 0, discarded: 0 });
    expect((await WorkoutVideo.findById(video._id).lean())?.status).toBe('ready');
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain(video.key);

    remove.mockRestore();
    expect(await expiry.runTick(NOW)).toEqual({ expired: 1, discarded: 0 });
  });

  it('does not touch videos that are already expired', async () => {
    const { expiry } = setup();
    await seedVideo(new Types.ObjectId().toString(), new Types.ObjectId().toString(), { status: 'expired', expiresAt: new Date(NOW.getTime() - HOUR_MS) });
    expect(await expiry.runTick(NOW)).toEqual({ expired: 0, discarded: 0 });
  });
});

describe('deleting a patient purges their videos', () => {
  const buildPatients = (expiry: ReturnType<typeof setup>['expiry']) =>
    createPatientService({
      cipher: createFieldCipher('e'.repeat(48), 'clinical'),
      audit: createTestAudit(),
      logger: createSilentLogger(),
      currentNoticeVersion: async () => null,
      cascades: [{ name: 'workoutVideos', run: expiry.purgeForPatient }],
    });

  const inactivePatient = async (patients: ReturnType<typeof buildPatients>, email: string) => {
    const created = await patients.create(buildPatientInput({ email }), TEST_ACTOR);
    await patients.setStatus(created.id, 'inactive', TEST_ACTOR);
    return created;
  };

  it('deletes every object and record of the patient, whatever its status, and leaves those of others', async () => {
    const { storage, expiry } = setup();
    const patients = buildPatients(expiry);
    const gone = await inactivePatient(patients, 'uno@example.com');
    const other = await inactivePatient(patients, 'dos@example.com');
    const ready = await seedReady(storage, gone.id, new Date(NOW.getTime() + HOUR_MS));
    const pending = await seedVideo(gone.id, new Types.ObjectId().toString());
    storage.bucket.put(pending.key, MP4_BYTES, 'video/mp4');
    const expired = await seedVideo(gone.id, new Types.ObjectId().toString(), { status: 'expired' });
    const kept = await seedReady(storage, other.id, new Date(NOW.getTime() + HOUR_MS));

    await patients.remove(gone.id, TEST_ACTOR);

    expect(await WorkoutVideo.countDocuments({ patientId: gone.id })).toBe(0);
    expect(storage.bucket.keys()).toEqual([kept.key]);
    expect(storage.removed).toEqual(expect.arrayContaining([ready.key, pending.key, expired.key]));
    expect(await WorkoutVideo.countDocuments({ patientId: other.id })).toBe(1);
    expect(await AuditLog.countDocuments({ action: 'patient.cascade_failed' })).toBe(0);
  });

  it('still deletes the records and reports patient.cascade_failed when the bucket fails', async () => {
    const { storage, expiry } = setup();
    const patients = buildPatients(expiry);
    const gone = await inactivePatient(patients, 'uno@example.com');
    await seedReady(storage, gone.id, new Date(NOW.getTime() + HOUR_MS));
    vi.spyOn(storage, 'remove').mockRejectedValue(new Error('R2 down'));

    await patients.remove(gone.id, TEST_ACTOR);

    expect(await Patient.exists({ _id: gone.id })).toBeNull();
    expect(await WorkoutVideo.countDocuments({ patientId: gone.id })).toBe(0);
    const failed = await AuditLog.findOne({ action: 'patient.cascade_failed' }).lean();
    expect(failed?.after).toMatchObject({ steps: ['workoutVideos'] });
  });
});
