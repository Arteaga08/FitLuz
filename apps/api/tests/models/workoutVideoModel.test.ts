import { Types } from 'mongoose';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { WorkoutVideoDto, WorkoutVideoStatus } from '@app/shared';
import { WorkoutVideo } from '../../src/models/WorkoutVideo';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('workout_video_model_test');

const fields = (overrides: Record<string, unknown> = {}) => ({
  patientId: new Types.ObjectId(),
  logId: new Types.ObjectId(),
  entryId: 'a1b2c3d4e5f60718',
  key: 'workout-videos/3f2b8c1e-5d4a-4e7b-9c1d-2a6f8e0b7c34',
  contentType: 'video/mp4',
  sizeBytes: 20_000_000,
  ...overrides,
});

// Invalid values are the point of several tests: the cast skips the compile-time check, the schema does the real one.
const build = (overrides: Record<string, unknown> = {}) => fields(overrides) as never;

describe('WorkoutVideo model', () => {
  it('starts as pending with no ready or expiry date', async () => {
    const video = await WorkoutVideo.create(build());
    expect(video.status).toBe('pending');
    expect(video.readyAt).toBeNull();
    expect(video.expiresAt).toBeNull();
    expect(video.createdAt).toBeInstanceOf(Date);
  });

  it('stores nothing clinical in clear: only ids, the opaque key, type and size', () => {
    expect(Object.keys(WorkoutVideo.schema.paths).filter((path) => !path.startsWith('_')).sort()).toEqual(
      ['contentType', 'createdAt', 'entryId', 'expiresAt', 'key', 'logId', 'patientId', 'readyAt', 'sizeBytes', 'status', 'updatedAt'].sort(),
    );
  });

  it.each(['uploading', 'deleted', ''])('rejects the status %s', async (status) => {
    await expect(WorkoutVideo.create(build({ status }))).rejects.toThrow();
  });

  it.each(['pending', 'ready', 'expired'])('accepts the status %s', async (status) => {
    await expect(WorkoutVideo.create(build({ status }))).resolves.toBeTruthy();
  });

  it.each(['video/quicktime', 'image/png', 'video/mp4; codecs=avc1'])('rejects the content type %s', async (contentType) => {
    await expect(WorkoutVideo.create(build({ contentType }))).rejects.toThrow();
  });

  it.each([0, -1, 100 * 1024 * 1024 + 1, 1.5])('rejects the size %s', async (sizeBytes) => {
    await expect(WorkoutVideo.create(build({ sizeBytes }))).rejects.toThrow();
  });

  it('accepts the 100 MB limit exactly', async () => {
    await expect(WorkoutVideo.create(build({ sizeBytes: 100 * 1024 * 1024 }))).resolves.toBeTruthy();
  });

  it.each(['patientId', 'logId', 'entryId', 'key', 'contentType', 'sizeBytes'])('requires %s', async (field) => {
    await expect(WorkoutVideo.create(build({ [field]: undefined }))).rejects.toThrow();
  });

  it('rejects an entry id that is not the fixed 16-hex id of an exercise', async () => {
    await expect(WorkoutVideo.create(build({ entryId: 'not-an-entry' }))).rejects.toThrow();
  });

  it('rejects a key outside the opaque pattern', async () => {
    await expect(WorkoutVideo.create(build({ key: 'workout-videos/../x' }))).rejects.toThrow();
  });

  it('declares the three indexes of the design', async () => {
    const indexes = WorkoutVideo.schema.indexes().map(([fields]) => fields);
    expect(indexes).toEqual(
      expect.arrayContaining([{ logId: 1, entryId: 1, status: 1 }, { status: 1, expiresAt: 1 }, { patientId: 1 }]),
    );
  });
});

describe('WorkoutVideoDto', () => {
  it('has the fields the design lists and no key or url', () => {
    expectTypeOf<WorkoutVideoDto>().toEqualTypeOf<{
      id: string;
      entryId: string;
      status: WorkoutVideoStatus;
      readyAt: string | null;
      expiresAt: string | null;
    }>();
    expectTypeOf<WorkoutVideoStatus>().toEqualTypeOf<'pending' | 'ready' | 'expired'>();
  });
});
