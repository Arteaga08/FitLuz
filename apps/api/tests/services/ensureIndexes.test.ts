import { readdirSync } from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Measurement } from '../../src/models/Measurement';
import { Plan } from '../../src/models/Plan';
import { TelegramLink } from '../../src/models/TelegramLink';
import { WorkoutLog } from '../../src/models/WorkoutLog';
import { INDEXED_MODELS, ensureIndexes } from '../../src/services/ensureIndexes';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('ensure_indexes_test');

// Files in models/ that only export shared schemas.
const NOT_MODELS = ['libraryTerm', 'planShapes'];

describe('ensureIndexes', () => {
  // A model added later and forgotten here would run without its unique indexes in production.
  it('covers every model', async () => {
    const files = readdirSync(path.join(__dirname, '../../src/models'))
      .map((file) => file.replace('.ts', ''))
      .filter((name) => !NOT_MODELS.includes(name));
    await Promise.all(files.map((name) => import(`../../src/models/${name}`)));
    const covered = INDEXED_MODELS.map((model) => model.modelName).sort();
    expect(covered).toEqual(mongoose.modelNames().sort());
  });

  // Production connects with autoIndex off.
  it('creates the unique indexes the guarantees depend on', async () => {
    await Promise.all([Plan, Measurement, TelegramLink].map((model) => model.init()));
    await Promise.all([Plan, Measurement, TelegramLink].map((model) => model.collection.dropIndexes()));
    await ensureIndexes({ error: () => undefined });
    const names = async (model: { collection: { indexes: () => Promise<{ unique?: boolean }[]> } }) =>
      (await model.collection.indexes()).filter((index) => index.unique).length;
    expect(await names(Plan)).toBeGreaterThan(0);
    expect(await names(Measurement)).toBeGreaterThan(0);
    expect(await names(TelegramLink)).toBeGreaterThan(0);
  });

  it('keeps one workout log per patient, day and session', async () => {
    await WorkoutLog.init();
    await WorkoutLog.collection.dropIndexes();
    await ensureIndexes({ error: () => undefined });
    const unique = (await WorkoutLog.collection.indexes()).filter((index) => index.unique).map((index) => index.key);
    expect(unique).toContainEqual({ patientId: 1, date: 1, sessionDay: 1 });
    expect(unique).not.toContainEqual({ patientId: 1, date: 1 });
  });
});
