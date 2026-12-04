import type { Model, Types } from 'mongoose';
import { DEFAULT_CATEGORIES, DEFAULT_EQUIPMENT, DEFAULT_EXERCISES } from '../config/libraryDefaults';
import type { DefaultTerm } from '../config/libraryDefaults';
import { Exercise } from '../models/Exercise';
import { ExerciseCategory } from '../models/ExerciseCategory';
import { ExerciseEquipment } from '../models/ExerciseEquipment';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import { normalizeText } from '../utils/normalizeText';
import type { AuditService } from './auditService';

type LibraryDefaultsServiceDeps = { audit: Pick<AuditService, 'record'> };
type SeedResult = { categories: number; equipment: number; exercises: number; skipped: number };

// Anything with a name, a nameKey and a seedKey: categories, equipment and exercises all fit.
type Seedable = Model<{ name: string; nameKey: string; seedKey?: string | null | undefined }>;
type SeedOutcome = { created: boolean; id: Types.ObjectId };

const createLibraryDefaultsService = ({ audit }: LibraryDefaultsServiceDeps) => {
  // Never overwrites: a seed key already present (even renamed or archived) is left alone, and a name she already
  // uses herself is reused instead of duplicated. The caller gets the id to link exercises to.
  const seedOne = async (
    model: Seedable,
    item: { key: string; name: string },
    extra: Record<string, unknown> = {},
  ): Promise<SeedOutcome | null> => {
    const bySeed = await model.findOne({ seedKey: item.key }).select('_id');
    if (bySeed) return { created: false, id: bySeed._id };
    const byName = await model.findOne({ nameKey: normalizeText(item.name) }).select('_id');
    if (byName) return { created: false, id: byName._id };
    try {
      const doc = await model.create({ name: item.name, seedKey: item.key, ...extra });
      return { created: true, id: doc._id };
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      return null;
    }
  };

  const seedTerms = async (model: Seedable, items: readonly DefaultTerm[]) => {
    const ids = new Map<string, Types.ObjectId>();
    let created = 0;
    for (const item of items) {
      const outcome = await seedOne(model, item);
      if (!outcome) continue;
      ids.set(item.key, outcome.id);
      if (outcome.created) created += 1;
    }
    return { ids, created, skipped: items.length - created };
  };

  const seed = async (): Promise<SeedResult> => {
    const categories = await seedTerms(ExerciseCategory as unknown as Seedable, DEFAULT_CATEGORIES);
    const equipment = await seedTerms(ExerciseEquipment as unknown as Seedable, DEFAULT_EQUIPMENT);

    let exercises = 0;
    let skipped = categories.skipped + equipment.skipped;
    for (const item of DEFAULT_EXERCISES) {
      const categoryId = categories.ids.get(item.categoryKey);
      const equipmentId = equipment.ids.get(item.equipmentKey);
      const outcome = categoryId && equipmentId ? await seedOne(Exercise as unknown as Seedable, item, { categoryId, equipmentId }) : null;
      if (outcome?.created) exercises += 1;
      else skipped += 1;
    }

    const result = { categories: categories.created, equipment: equipment.created, exercises, skipped };
    // One entry per run, counts only.
    await audit.record({ actorType: 'system', action: 'library.seeded', module: 'library', after: result });
    return result;
  };

  return { seed };
};

type LibraryDefaultsService = ReturnType<typeof createLibraryDefaultsService>;

export { createLibraryDefaultsService };
export type { LibraryDefaultsService, SeedResult };
