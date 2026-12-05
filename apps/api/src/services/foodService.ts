import type { FoodDto, PaginationMeta } from '@app/shared';
import { Types } from 'mongoose';
import { FOOD_AUTOCOMPLETE_MAX, FOOD_LIST_MAX } from '../config/library';
import { Food } from '../models/Food';
import { AppError } from '../utils/AppError';
import { buildMeta, escapeRegex, parseListQuery } from '../utils/listQuery';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import { normalizeText } from '../utils/normalizeText';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';

type FoodServiceDeps = { audit: Pick<AuditService, 'record'> };
type FoodInput = { name: string; defaultPortion?: string };
type FoodUpdateInput = { name?: string; defaultPortion?: string };
type FoodList = { items: FoodDto[]; meta: PaginationMeta };

const NOT_FOUND_MESSAGE = 'No encontramos ese alimento.';
const DUPLICATE_MESSAGE = 'Ya tienes ese alimento guardado.';

const toDto = (doc: { id: string; name: string; defaultPortion: string }): FoodDto => ({
  id: doc.id,
  name: doc.name,
  defaultPortion: doc.defaultPortion,
});

const createFoodService = ({ audit }: FoodServiceDeps) => {
  // Only ids and field names: the name is the practitioner's own wording and stays out of the audit log.
  const record = (actor: Actor, action: string, targetId: string, after?: unknown): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action: `food.${action}`, module: 'library', targetId, ip: actor.ip, after });

  // Serves the library screen and the autocomplete: 10 results by default, never more than 50.
  const list = async (query: Record<string, unknown>): Promise<FoodList> => {
    const parsed = parseListQuery(query, {
      allowedSort: ['nameKey'],
      allowedFilters: [],
      defaultSort: 'nameKey',
      defaultLimit: FOOD_AUTOCOMPLETE_MAX,
      maxLimit: FOOD_LIST_MAX,
    });
    // The user's text is always regex-escaped and matched anywhere in the accent-free key.
    const filter = parsed.search ? { nameKey: new RegExp(escapeRegex(normalizeText(parsed.search))) } : {};
    const [rows, total] = await Promise.all([
      Food.find(filter).sort({ ...parsed.sort, _id: 1 }).skip(parsed.skip).limit(parsed.limit),
      Food.countDocuments(filter),
    ]);
    return { items: rows.map(toDto), meta: buildMeta(total, parsed.page, parsed.limit) };
  };

  const create = async (input: FoodInput, actor: Actor): Promise<FoodDto> => {
    try {
      const doc = await Food.create({ name: input.name, defaultPortion: input.defaultPortion ?? '' });
      await record(actor, 'created', doc.id);
      return toDto(doc);
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(DUPLICATE_MESSAGE, 409);
      throw error;
    }
  };

  // Loads and saves the document so the model hook keeps nameKey in step with name.
  const update = async (id: string, input: FoodUpdateInput, actor: Actor): Promise<FoodDto> => {
    const doc = Types.ObjectId.isValid(id) ? await Food.findById(id) : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    const fields: string[] = [];
    if (input.name !== undefined) {
      doc.name = input.name;
      fields.push('name');
    }
    if (input.defaultPortion !== undefined) {
      doc.defaultPortion = input.defaultPortion;
      fields.push('defaultPortion');
    }
    try {
      await doc.save();
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(DUPLICATE_MESSAGE, 409);
      throw error;
    }
    await record(actor, 'updated', doc.id, { fields });
    return toDto(doc);
  };

  // A real delete: plans keep the food name as text, so nothing references the document.
  const remove = async (id: string, actor: Actor): Promise<void> => {
    const doc = Types.ObjectId.isValid(id) ? await Food.findByIdAndDelete(id) : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    await record(actor, 'deleted', doc.id);
  };

  // For plans (B5): saves a food the first time it is used. An existing one is returned untouched; two requests
  // racing on the same name resolve to one document by re-reading after the duplicate-key error.
  const saveIfMissing = async (input: FoodInput): Promise<FoodDto> => {
    const nameKey = normalizeText(input.name);
    const existing = await Food.findOne({ nameKey });
    if (existing) return toDto(existing);
    try {
      return toDto(await Food.create({ name: input.name, defaultPortion: input.defaultPortion ?? '' }));
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      const winner = await Food.findOne({ nameKey });
      if (!winner) throw error;
      return toDto(winner);
    }
  };

  return { list, create, update, remove, saveIfMissing };
};

type FoodService = ReturnType<typeof createFoodService>;

export { createFoodService };
export type { FoodInput, FoodList, FoodService, FoodUpdateInput };
