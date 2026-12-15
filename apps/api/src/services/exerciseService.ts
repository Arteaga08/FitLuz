import type { ExerciseDto, ExerciseMeasure, PaginationMeta } from '@app/shared';
import { Types } from 'mongoose';
import { Exercise } from '../models/Exercise';
import { ExerciseCategory } from '../models/ExerciseCategory';
import { AppError } from '../utils/AppError';
import { buildMeta, escapeRegex, parseListQuery } from '../utils/listQuery';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import { normalizeText } from '../utils/normalizeText';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';
import { toExerciseDto } from './exerciseMapper';
import type { ExerciseRow } from './exerciseMapper';
import type { LibraryTermService } from './libraryTermService';

type ExerciseServiceDeps = {
  audit: Pick<AuditService, 'record'>;
  categories: Pick<LibraryTermService, 'assertActive' | 'namesById'>;
  equipment: Pick<LibraryTermService, 'assertActive' | 'namesById'>;
};

type ExerciseCreateInput = { name: string; measure?: ExerciseMeasure; categoryId: string; equipmentId: string };
type ExerciseUpdateInput = { name?: string; measure?: ExerciseMeasure; categoryId?: string; equipmentId?: string; active?: boolean };
type ExerciseSnapshot = { name: string; measure: ExerciseMeasure; categoryName: string; equipmentName: string };
type ExerciseList = { items: ExerciseDto[]; meta: PaginationMeta };

const NOT_FOUND_MESSAGE = 'No encontramos ese ejercicio.';
const DUPLICATE_MESSAGE = 'Ya tienes un ejercicio con ese nombre.';

const createExerciseService = ({ audit, categories, equipment }: ExerciseServiceDeps) => {
  // Only ids and field names: names and image urls stay out of the audit log.
  const record = (actor: Actor, action: string, targetId: string, after?: unknown): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action: `exercise.${action}`, module: 'library', targetId, ip: actor.ip, after });

  // One query per collection, however many rows there are.
  const toDtos = async (rows: ExerciseRow[]): Promise<ExerciseDto[]> => {
    const [categoryNames, equipmentNames] = await Promise.all([
      categories.namesById(rows.map((row) => row.categoryId.toString())),
      equipment.namesById(rows.map((row) => row.equipmentId.toString())),
    ]);
    return rows.map((row) => toExerciseDto(row, { categories: categoryNames, equipment: equipmentNames }));
  };

  const findDoc = async (id: string) => {
    const doc = Types.ObjectId.isValid(id) ? await Exercise.findById(id) : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return doc;
  };

  const get = async (id: string): Promise<ExerciseDto> => {
    const [dto] = await toDtos([(await findDoc(id)).toObject()]);
    if (!dto) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return dto;
  };

  const list = async (query: Record<string, unknown>): Promise<ExerciseList> => {
    const parsed = parseListQuery(query, {
      allowedSort: ['nameKey'],
      allowedFilters: ['categoryId', 'equipmentId', 'includeArchived'],
      defaultSort: 'nameKey',
    });
    const filter: Record<string, unknown> = {};
    if (parsed.filters.includeArchived !== 'true') filter.active = true;
    // Malformed ids match nothing instead of failing the cast.
    const asId = (value: string) => (Types.ObjectId.isValid(value) ? new Types.ObjectId(value) : null);
    if (parsed.filters.categoryId) filter.categoryId = asId(parsed.filters.categoryId);
    if (parsed.filters.equipmentId) filter.equipmentId = asId(parsed.filters.equipmentId);
    // The user's text is always regex-escaped and matched against the accent-free key.
    if (parsed.search) filter.nameKey = new RegExp(escapeRegex(normalizeText(parsed.search)));
    // Grouped by category (A-Z), then by name, so a page never splits a category out of order.
    const [rows, total] = await Promise.all([
      Exercise.aggregate<ExerciseRow>([
        { $match: filter },
        { $lookup: { from: ExerciseCategory.collection.name, localField: 'categoryId', foreignField: '_id', as: 'category' } },
        { $addFields: { categoryKey: { $ifNull: [{ $first: '$category.nameKey' }, ''] } } },
        { $sort: { categoryKey: 1, ...parsed.sort, _id: 1 } },
        { $skip: parsed.skip },
        { $limit: parsed.limit },
        { $project: { category: 0, categoryKey: 0 } },
      ]),
      Exercise.countDocuments(filter),
    ]);
    return { items: await toDtos(rows), meta: buildMeta(total, parsed.page, parsed.limit) };
  };

  const create = async (input: ExerciseCreateInput, actor: Actor): Promise<ExerciseDto> => {
    await Promise.all([categories.assertActive(input.categoryId), equipment.assertActive(input.equipmentId)]);
    try {
      const doc = await Exercise.create(input);
      await record(actor, 'created', doc.id);
      return get(doc.id);
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(DUPLICATE_MESSAGE, 409);
      throw error;
    }
  };

  // Loads and saves the document so the model hook keeps nameKey in step with name.
  const update = async (id: string, input: ExerciseUpdateInput, actor: Actor): Promise<ExerciseDto> => {
    const doc = await findDoc(id);
    const fields: string[] = [];
    if (input.name !== undefined) {
      doc.name = input.name;
      fields.push('name');
    }
    if (input.measure !== undefined) {
      doc.measure = input.measure;
      fields.push('measure');
    }
    // Moving into an archived category is refused; keeping the current (archived) one is fine.
    if (input.categoryId !== undefined) {
      if (input.categoryId.toLowerCase() !== doc.categoryId.toString()) await categories.assertActive(input.categoryId);
      doc.categoryId = new Types.ObjectId(input.categoryId);
      fields.push('categoryId');
    }
    if (input.equipmentId !== undefined) {
      if (input.equipmentId.toLowerCase() !== doc.equipmentId.toString()) await equipment.assertActive(input.equipmentId);
      doc.equipmentId = new Types.ObjectId(input.equipmentId);
      fields.push('equipmentId');
    }
    if (input.active !== undefined) {
      doc.active = input.active;
      fields.push('active');
    }
    try {
      await doc.save();
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(DUPLICATE_MESSAGE, 409);
      throw error;
    }
    await record(actor, 'updated', doc.id, { fields });
    return get(doc.id);
  };

  // For plans and templates: the three names copied into each routine entry. One query per collection; archived
  // exercises and terms are included (an old plan may point to them). Malformed and unknown ids are skipped.
  const snapshotsByIds = async (ids: readonly string[]): Promise<Map<string, ExerciseSnapshot>> => {
    const valid = [...new Set(ids)].filter((id) => Types.ObjectId.isValid(id));
    const rows = valid.length > 0 ? await Exercise.find({ _id: { $in: valid } }).select('name measure categoryId equipmentId').lean() : [];
    const [categoryNames, equipmentNames] = await Promise.all([
      categories.namesById(rows.map((row) => row.categoryId.toString())),
      equipment.namesById(rows.map((row) => row.equipmentId.toString())),
    ]);
    return new Map(
      rows.map((row) => [
        row._id.toString(),
        {
          name: row.name,
          measure: row.measure ?? 'reps_weight',
          categoryName: categoryNames.get(row.categoryId.toString()) ?? '',
          equipmentName: equipmentNames.get(row.equipmentId.toString()) ?? '',
        },
      ]),
    );
  };

  return { list, get, create, update, findDoc, snapshotsByIds };
};

type ExerciseService = ReturnType<typeof createExerciseService>;

export { createExerciseService };
export type { ExerciseCreateInput, ExerciseList, ExerciseService, ExerciseSnapshot, ExerciseUpdateInput };
