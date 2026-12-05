import type { DietTemplateDto, PaginationMeta, RoutineTemplateDto } from '@app/shared';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { DietTemplate } from '../models/DietTemplate';
import { RoutineTemplate } from '../models/RoutineTemplate';
import { AppError } from '../utils/AppError';
import { buildMeta, escapeRegex, parseListQuery } from '../utils/listQuery';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import { normalizeText } from '../utils/normalizeText';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';
import type { BaseWeekInput, DietDaysInput, PlanContentBuilder } from './planContent';
import { toDietTemplateDto, toRoutineTemplateDto } from './planMapper';

type TemplateKind = 'routine_template' | 'diet_template';
type Content = Record<string, unknown>;

type TemplateServiceDeps<Doc, Input, Dto> = {
  model: Model<Doc>;
  kind: TemplateKind;
  audit: Pick<AuditService, 'record'>;
  toDto: (doc: Doc & { id: string }) => Dto;
  // The content fields to write for the fields the client sent (snapshots and ordering included).
  build: (input: Input) => Promise<Content>;
  // Runs after a successful write; it must never throw.
  afterSave?: (content: Content, templateId: string) => Promise<void>;
};

type TemplateList<Dto> = { items: Dto[]; meta: PaginationMeta };

const DUPLICATE_MESSAGE = 'Ya tienes una plantilla con ese nombre.';
const NOT_FOUND_MESSAGE = 'No encontramos esa plantilla.';
const GONE_MESSAGE = 'Esa plantilla ya no existe.';

// One factory for both kinds: the content is built by `build`, everything else is the same.
const createTemplateService = <Doc extends { name: string; nameKey: string }, Input extends { name?: string }, Dto>({
  model,
  kind,
  audit,
  toDto,
  build,
  afterSave,
}: TemplateServiceDeps<Doc, Input, Dto>) => {
  // Only ids and field names: names and content stay out of the audit log.
  const record = (actor: Actor, action: string, targetId: string, after?: unknown): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action: `${kind}.${action}`, module: 'plans', targetId, ip: actor.ip, after });

  const findDoc = async (id: string) => {
    const doc = Types.ObjectId.isValid(id) ? await model.findById(id) : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return doc;
  };

  const save = async (write: () => Promise<{ id: string }>): Promise<{ id: string }> => {
    try {
      return await write();
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(DUPLICATE_MESSAGE, 409);
      throw error;
    }
  };

  const list = async (query: Record<string, unknown>): Promise<TemplateList<Dto>> => {
    const parsed = parseListQuery(query, { allowedSort: ['nameKey'], allowedFilters: [], defaultSort: 'nameKey' });
    // The user's text is always regex-escaped and matched anywhere in the accent-free key.
    const filter = parsed.search ? { nameKey: new RegExp(escapeRegex(normalizeText(parsed.search))) } : {};
    const [rows, total] = await Promise.all([
      model.find(filter).sort({ ...parsed.sort, _id: 1 }).skip(parsed.skip).limit(parsed.limit),
      model.countDocuments(filter),
    ]);
    return { items: rows.map((row) => toDto(row as Doc & { id: string })), meta: buildMeta(total, parsed.page, parsed.limit) };
  };

  const get = async (id: string): Promise<Dto> => toDto((await findDoc(id)) as Doc & { id: string });

  const create = async (input: Input & { name: string }, actor: Actor): Promise<Dto> => {
    const content = await build(input);
    const doc = (await save(() => model.create({ name: input.name, ...content } as never) as Promise<{ id: string }>)) as Doc & { id: string };
    await afterSave?.(content, doc.id);
    await record(actor, 'created', doc.id);
    return toDto(doc);
  };

  // Loads and saves the document so the model hook keeps nameKey in step with name.
  const update = async (id: string, input: Input, actor: Actor): Promise<Dto> => {
    const doc = await findDoc(id);
    const content = await build(input);
    if (input.name !== undefined) doc.set('name', input.name);
    doc.set(content);
    await save(() => doc.save() as Promise<{ id: string }>);
    await afterSave?.(content, doc.id);
    const fields = Object.entries(input).filter(([, value]) => value !== undefined).map(([key]) => key);
    await record(actor, 'updated', doc.id, { fields });
    return toDto(doc as Doc & { id: string });
  };

  // A real delete: plans keep their own copy of the content.
  const remove = async (id: string, actor: Actor): Promise<void> => {
    const doc = Types.ObjectId.isValid(id) ? await model.findByIdAndDelete(id) : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    await record(actor, 'deleted', id);
  };

  // For applying it to a plan: from there a missing template is a bad request, not a missing page.
  const getContent = async (id: string): Promise<Dto> => {
    const doc = Types.ObjectId.isValid(id) ? await model.findById(id) : null;
    if (!doc) throw new AppError(GONE_MESSAGE, 400);
    return toDto(doc as Doc & { id: string });
  };

  return { list, get, create, update, remove, getContent };
};

type RoutineTemplateInput = { name?: string; baseWeek?: BaseWeekInput };
type DietTemplateInput = { name?: string; days?: DietDaysInput; notes?: string };
type KindDeps = { audit: Pick<AuditService, 'record'>; content: Pick<PlanContentBuilder, 'buildBaseWeek' | 'buildDietDays' | 'saveFoods'> };

const createRoutineTemplateService = ({ audit, content }: KindDeps) =>
  createTemplateService<InstanceType<typeof RoutineTemplate>, RoutineTemplateInput, RoutineTemplateDto>({
    model: RoutineTemplate as never,
    kind: 'routine_template',
    audit,
    toDto: toRoutineTemplateDto,
    build: async (input) => (input.baseWeek === undefined ? {} : { baseWeek: await content.buildBaseWeek(input.baseWeek) }),
  });

const createDietTemplateService = ({ audit, content }: KindDeps) =>
  createTemplateService<InstanceType<typeof DietTemplate>, DietTemplateInput, DietTemplateDto>({
    model: DietTemplate as never,
    kind: 'diet_template',
    audit,
    toDto: toDietTemplateDto,
    build: async (input) => ({
      ...(input.days === undefined ? {} : { days: content.buildDietDays(input.days) }),
      ...(input.notes === undefined ? {} : { notes: input.notes }),
    }),
    afterSave: async (saved, templateId) => {
      if (saved.days) await content.saveFoods({ days: saved.days as never, notes: '' }, { templateId });
    },
  });

type RoutineTemplateService = ReturnType<typeof createRoutineTemplateService>;
type DietTemplateService = ReturnType<typeof createDietTemplateService>;

export { createDietTemplateService, createRoutineTemplateService };
export type { DietTemplateInput, DietTemplateService, RoutineTemplateInput, RoutineTemplateService };
