import type { TagDto } from '@app/shared';
import { Patient } from '../models/Patient';
import { Tag } from '../models/Tag';
import { AppError } from '../utils/AppError';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';

type TagServiceDeps = { audit: Pick<AuditService, 'record'> };
type TagInput = { name?: string; color?: string };

const NOT_FOUND_MESSAGE = 'No encontramos esa etiqueta.';
const DUPLICATE_MESSAGE = 'Ya tienes una etiqueta con ese nombre.';

const toDto = (tag: { id: string; name: string; color?: string | null }): TagDto => ({
  id: tag.id,
  name: tag.name,
  color: tag.color ?? '',
});

const createTagService = ({ audit }: TagServiceDeps) => {
  const record = (actor: Actor, action: string, targetId: string): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action, module: 'tags', targetId, ip: actor.ip });

  const list = async (): Promise<TagDto[]> => (await Tag.find().sort({ nameKey: 1 })).map(toDto);

  const create = async (input: TagInput, actor: Actor): Promise<TagDto> => {
    try {
      const tag = await Tag.create(input);
      await record(actor, 'tag.created', tag.id);
      return toDto(tag);
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(DUPLICATE_MESSAGE, 409);
      throw error;
    }
  };

  // Loads and saves the document so the model hook keeps nameKey in step with name.
  const update = async (id: string, input: TagInput, actor: Actor): Promise<TagDto> => {
    const tag = await Tag.findById(id);
    if (!tag) throw new AppError(NOT_FOUND_MESSAGE, 404);
    if (input.name !== undefined) tag.name = input.name;
    if (input.color !== undefined) tag.color = input.color;
    try {
      await tag.save();
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(DUPLICATE_MESSAGE, 409);
      throw error;
    }
    await record(actor, 'tag.updated', tag.id);
    return toDto(tag);
  };

  const remove = async (id: string, actor: Actor): Promise<void> => {
    const tag = await Tag.findByIdAndDelete(id);
    if (!tag) throw new AppError(NOT_FOUND_MESSAGE, 404);
    await Patient.updateMany({ tagIds: tag._id }, { $pull: { tagIds: tag._id } });
    await record(actor, 'tag.deleted', tag.id);
  };

  return { list, create, update, remove };
};

type TagService = ReturnType<typeof createTagService>;

export { createTagService };
export type { TagInput, TagService };
