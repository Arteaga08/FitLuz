import { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStubStorage } from '../../src/integrations/storage/stubStorage';
import { AuditLog } from '../../src/models/AuditLog';
import { Exercise } from '../../src/models/Exercise';
import { createExerciseImageService } from '../../src/services/exerciseImageService';
import { createExerciseService } from '../../src/services/exerciseService';
import { createCategoryService, createEquipmentService } from '../../src/services/libraryTermService';
import { buildImage, createTestExercise } from '../helpers/libraryFixtures';
import { TEST_ACTOR, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('exercise_image_service_test');

const build = () => {
  const audit = createTestAudit();
  const storage = createStubStorage();
  const logger = { warn: vi.fn() };
  const exercises = createExerciseService({
    audit,
    categories: createCategoryService({ audit }),
    equipment: createEquipmentService({ audit }),
  });
  const images = createExerciseImageService({ storage, exercises, audit, logger });
  return { storage, logger, images };
};

const file = () => ({ buffer: buildImage('png', 100) });
const missingId = () => new Types.ObjectId().toString();

afterEach(() => vi.restoreAllMocks());

describe('exerciseImageService.setImage', () => {
  it('uploads the photo, stores the reference and returns the exercise with its url only', async () => {
    const { images, storage } = build();
    const exercise = await createTestExercise();
    const dto = await images.setImage(exercise.id, file(), TEST_ACTOR);

    expect(storage.uploaded).toHaveLength(1);
    expect(dto.imageUrl).toBe(storage.uploaded[0]?.url);
    // The url itself contains the id (as real Cloudinary urls do); what must not exist is a field exposing it.
    expect(Object.keys(dto)).not.toContain('publicId');
    expect(Object.keys(dto)).not.toContain('image');
    const stored = await Exercise.findById(exercise.id);
    expect(stored?.image?.publicId).toBe(storage.uploaded[0]?.publicId);
    expect(storage.uploaded[0]?.publicId).toMatch(/^exercises\//);
  });

  it('answers 404 for a missing exercise and uploads nothing', async () => {
    const { images, storage } = build();
    await expect(images.setImage(missingId(), file(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    await expect(images.setImage('nope', file(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    expect(storage.uploaded).toHaveLength(0);
  });

  it('replaces the photo and deletes the previous one', async () => {
    const { images, storage } = build();
    const exercise = await createTestExercise();
    await images.setImage(exercise.id, file(), TEST_ACTOR);
    const first = storage.uploaded[0];
    const dto = await images.setImage(exercise.id, file(), TEST_ACTOR);

    expect(storage.uploaded).toHaveLength(2);
    expect(dto.imageUrl).toBe(storage.uploaded[1]?.url);
    expect(storage.removed).toEqual([first?.publicId]);
  });

  it('deletes the new upload and rethrows when saving the reference fails', async () => {
    const { images, storage } = build();
    const exercise = await createTestExercise();
    vi.spyOn(Exercise, 'findOneAndUpdate').mockRejectedValueOnce(new Error('db down'));

    await expect(images.setImage(exercise.id, file(), TEST_ACTOR)).rejects.toThrow('db down');
    expect(storage.removed).toEqual([storage.uploaded[0]?.publicId]);
    expect((await Exercise.findById(exercise.id))?.image).toBeNull();
  });

  it('answers 404 and cleans up when the exercise disappears during the upload', async () => {
    const { images, storage } = build();
    const exercise = await createTestExercise();
    vi.spyOn(Exercise, 'findOneAndUpdate').mockResolvedValueOnce(null);

    await expect(images.setImage(exercise.id, file(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    expect(storage.removed).toEqual([storage.uploaded[0]?.publicId]);
  });

  it('still succeeds when deleting the previous photo fails, logging only its public id', async () => {
    const { images, storage, logger } = build();
    const exercise = await createTestExercise();
    await images.setImage(exercise.id, file(), TEST_ACTOR);
    const previous = storage.uploaded[0]?.publicId;
    storage.remove = vi.fn().mockRejectedValue(new Error('provider says: api_secret=hunter2'));

    const dto = await images.setImage(exercise.id, file(), TEST_ACTOR);
    expect(dto.imageUrl).toBe(storage.uploaded[1]?.url);
    expect(logger.warn).toHaveBeenCalledWith({ publicId: previous }, expect.any(String));
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain('hunter2');
  });
});

describe('exerciseImageService.removeImage', () => {
  it('clears the reference and deletes the file from storage', async () => {
    const { images, storage } = build();
    const exercise = await createTestExercise();
    await images.setImage(exercise.id, file(), TEST_ACTOR);
    const dto = await images.removeImage(exercise.id, TEST_ACTOR);

    expect(dto.imageUrl).toBeNull();
    expect((await Exercise.findById(exercise.id))?.image).toBeNull();
    expect(storage.removed).toEqual([storage.uploaded[0]?.publicId]);
  });

  it('is idempotent when there is no photo: success, nothing removed, nothing audited', async () => {
    const { images, storage } = build();
    const exercise = await createTestExercise();
    const dto = await images.removeImage(exercise.id, TEST_ACTOR);
    expect(dto.imageUrl).toBeNull();
    expect(storage.removed).toEqual([]);
    expect(await AuditLog.countDocuments({ action: 'exercise.image_removed' })).toBe(0);
  });

  it('answers 404 for a missing exercise', async () => {
    await expect(build().images.removeImage(missingId(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('still succeeds when the provider fails to delete the file', async () => {
    const { images, storage, logger } = build();
    const exercise = await createTestExercise();
    await images.setImage(exercise.id, file(), TEST_ACTOR);
    storage.remove = vi.fn().mockRejectedValue(new Error('boom'));
    const dto = await images.removeImage(exercise.id, TEST_ACTOR);
    expect(dto.imageUrl).toBeNull();
    expect(logger.warn).toHaveBeenCalledTimes(1);
  });
});

describe('exerciseImageService audit', () => {
  it('records ids only: never the url nor the storage public id', async () => {
    const { images, storage } = build();
    const exercise = await createTestExercise();
    await images.setImage(exercise.id, file(), TEST_ACTOR);
    await images.removeImage(exercise.id, TEST_ACTOR);

    const logs = await AuditLog.find({ action: /^exercise\.image_/ }).sort({ createdAt: 1, _id: 1 }).lean();
    expect(logs.map((log) => log.action)).toEqual(['exercise.image_updated', 'exercise.image_removed']);
    expect(logs.every((log) => String(log.targetId) === exercise.id && log.module === 'library')).toBe(true);
    const serialized = JSON.stringify(logs);
    expect(serialized).not.toContain('stub.invalid');
    expect(serialized).not.toContain(storage.uploaded[0]?.publicId ?? 'x');
  });
});
