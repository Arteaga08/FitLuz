import type { ExerciseDto, ExerciseMeasure } from '@app/shared';
import type { Types } from 'mongoose';

type ExerciseRow = {
  _id: Types.ObjectId;
  name: string;
  measure?: ExerciseMeasure | null | undefined;
  categoryId: Types.ObjectId;
  equipmentId: Types.ObjectId;
  image?: { url: string } | null | undefined;
  active: boolean;
  seedKey?: string | null | undefined;
};

type ExerciseNames = { categories: ReadonlyMap<string, string>; equipment: ReadonlyMap<string, string> };

// The storage public id never leaves the server: only the image url is exposed.
const toExerciseDto = (row: ExerciseRow, names: ExerciseNames): ExerciseDto => ({
  id: row._id.toString(),
  name: row.name,
  // Documents saved before F7x have no measure: they count as reps and weight.
  measure: row.measure ?? 'reps_weight',
  categoryId: row.categoryId.toString(),
  categoryName: names.categories.get(row.categoryId.toString()) ?? '',
  equipmentId: row.equipmentId.toString(),
  equipmentName: names.equipment.get(row.equipmentId.toString()) ?? '',
  imageUrl: row.image?.url ?? null,
  isCustom: row.seedKey == null,
  active: row.active,
});

export { toExerciseDto };
export type { ExerciseNames, ExerciseRow };
