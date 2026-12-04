import { vi } from 'vitest';
import type { ImageType } from '../../src/config/library';
import { createLibraryServices } from '../../src/config/container';
import { createStubStorage } from '../../src/integrations/storage/stubStorage';
import { Exercise } from '../../src/models/Exercise';
import { ExerciseCategory } from '../../src/models/ExerciseCategory';
import { ExerciseEquipment } from '../../src/models/ExerciseEquipment';
import { createSilentLogger, createTestAudit } from './patientFixtures';

const ascii = (text: string): number[] => [...Buffer.from(text, 'ascii')];

// Real file signatures: enough for detectImageType, not enough to be a viewable picture.
const IMAGE_HEADERS: Record<ImageType, number[]> = {
  jpeg: [0xff, 0xd8, 0xff, 0xe0],
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  gif: ascii('GIF89a'),
  webp: [...ascii('RIFF'), 0x24, 0x00, 0x00, 0x00, ...ascii('WEBP')],
};

const MIME_TYPES: Record<ImageType, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
};

// A minimal valid image of the given type, padded with zeros up to `bytes` (header only by default).
const buildImage = (type: ImageType, bytes = 0): Buffer => {
  const header = Buffer.from(IMAGE_HEADERS[type]);
  return Buffer.concat([header, Buffer.alloc(Math.max(0, bytes - header.length))]);
};

const buildLargeBuffer = (type: ImageType, bytes: number): Buffer => buildImage(type, bytes);

// Options for supertest `.attach(field, buffer, options)`.
const attachOptions = (type: ImageType) => ({ filename: `test.${type}`, contentType: MIME_TYPES[type] });

const createTestCategory = (overrides: Record<string, unknown> = {}) => ExerciseCategory.create({ name: 'Pecho', ...overrides });

const createTestEquipment = (overrides: Record<string, unknown> = {}) => ExerciseEquipment.create({ name: 'Mancuernas', ...overrides });

// An exercise with its own category and equipment unless the overrides bring them.
const createTestExercise = async (overrides: { categoryId?: string; equipmentId?: string } & Record<string, unknown> = {}) => {
  const categoryId = overrides.categoryId ?? (await createTestCategory({ name: `Categoría ${Math.random()}` })).id;
  const equipmentId = overrides.equipmentId ?? (await createTestEquipment({ name: `Equipo ${Math.random()}` })).id;
  return Exercise.create({ name: 'Press de banca', ...overrides, categoryId, equipmentId });
};

// The library services wired like the container does it, over a stub storage and the test audit.
const createLibraryServicesForTest = () => {
  const audit = createTestAudit();
  const storage = createStubStorage();
  const logger = { ...createSilentLogger(), warn: vi.fn() };
  return { audit, storage, logger, ...createLibraryServices({ storage, audit, logger }) };
};

export { MIME_TYPES, createLibraryServicesForTest, attachOptions, buildImage, buildLargeBuffer, createTestCategory, createTestEquipment, createTestExercise };
