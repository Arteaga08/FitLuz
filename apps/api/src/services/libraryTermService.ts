import type { LibraryTermDto } from '@app/shared';
import { Types } from 'mongoose';
import { ExerciseCategory } from '../models/ExerciseCategory';
import { ExerciseEquipment } from '../models/ExerciseEquipment';
import { AppError } from '../utils/AppError';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';

type LibraryTermModel = typeof ExerciseCategory | typeof ExerciseEquipment;
type LibraryTermUpdateInput = { name?: string; active?: boolean };

// Wording differs by kind ("categoría" is feminine, "equipo" masculine), so each kind brings its own messages.
type LibraryTermServiceDeps = {
  model: LibraryTermModel;
  auditPrefix: string;
  messages: { duplicate: string; notFound: string; missing: string; archived: string };
  audit: Pick<AuditService, 'record'>;
};

const toDto = (doc: { id: string; name: string; active: boolean; seedKey?: string | null | undefined }): LibraryTermDto => ({
  id: doc.id,
  name: doc.name,
  active: doc.active,
  // Only the terms created by seed-defaults carry a seedKey.
  isCustom: doc.seedKey == null,
});

const createLibraryTermService = ({ model, auditPrefix, messages, audit }: LibraryTermServiceDeps) => {
  // Only ids and field names: the name is the practitioner's own wording and stays out of the audit log.
  const record = (actor: Actor, action: string, targetId: string, after?: unknown): Promise<void> =>
    audit.record({
      actorType: 'user',
      actorId: actor.actorId,
      action: `${auditPrefix}.${action}`,
      module: 'library',
      targetId,
      ip: actor.ip,
      after,
    });

  const list = async ({ includeArchived }: { includeArchived: boolean }): Promise<LibraryTermDto[]> => {
    const docs = await model.find(includeArchived ? {} : { active: true }).sort({ nameKey: 1 });
    return docs.map(toDto);
  };

  const create = async (input: { name: string }, actor: Actor): Promise<LibraryTermDto> => {
    try {
      const doc = await model.create({ name: input.name });
      await record(actor, 'created', doc.id);
      return toDto(doc);
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(messages.duplicate, 409);
      throw error;
    }
  };

  // Loads and saves the document so the model hook keeps nameKey in step with name.
  const update = async (id: string, input: LibraryTermUpdateInput, actor: Actor): Promise<LibraryTermDto> => {
    const doc = Types.ObjectId.isValid(id) ? await model.findById(id) : null;
    if (!doc) throw new AppError(messages.notFound, 404);
    const fields: string[] = [];
    if (input.name !== undefined) {
      doc.name = input.name;
      fields.push('name');
    }
    if (input.active !== undefined) {
      doc.active = input.active;
      fields.push('active');
    }
    try {
      await doc.save();
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(messages.duplicate, 409);
      throw error;
    }
    await record(actor, 'updated', doc.id, { fields });
    return toDto(doc);
  };

  // Used by exercises: a term that is gone or archived cannot receive new exercises.
  const assertActive = async (id: string): Promise<void> => {
    const doc = Types.ObjectId.isValid(id) ? await model.findById(id).select('active') : null;
    if (!doc) throw new AppError(messages.missing, 400);
    if (!doc.active) throw new AppError(messages.archived, 400);
  };

  // Names for exercise listings, archived terms included (their exercises still exist). Bad ids are skipped.
  const namesById = async (ids: readonly string[]): Promise<Map<string, string>> => {
    const valid = [...new Set(ids)].filter((id) => Types.ObjectId.isValid(id));
    const docs = valid.length > 0 ? await model.find({ _id: { $in: valid } }).select('name') : [];
    return new Map(docs.map((doc) => [doc.id, doc.name]));
  };

  return { list, create, update, assertActive, namesById };
};

type LibraryTermService = ReturnType<typeof createLibraryTermService>;
type KindDeps = { audit: Pick<AuditService, 'record'> };

const createCategoryService = ({ audit }: KindDeps): LibraryTermService =>
  createLibraryTermService({
    model: ExerciseCategory,
    auditPrefix: 'exercise_category',
    audit,
    messages: {
      duplicate: 'Ya tienes una categoría con ese nombre.',
      notFound: 'No encontramos esa categoría.',
      missing: 'Esa categoría ya no existe.',
      archived: 'Esa categoría está archivada.',
    },
  });

const createEquipmentService = ({ audit }: KindDeps): LibraryTermService =>
  createLibraryTermService({
    model: ExerciseEquipment,
    auditPrefix: 'exercise_equipment',
    audit,
    messages: {
      duplicate: 'Ya tienes un equipo con ese nombre.',
      notFound: 'No encontramos ese equipo.',
      missing: 'Ese equipo ya no existe.',
      archived: 'Ese equipo está archivado.',
    },
  });

export { createCategoryService, createEquipmentService, createLibraryTermService };
export type { LibraryTermService, LibraryTermUpdateInput };
