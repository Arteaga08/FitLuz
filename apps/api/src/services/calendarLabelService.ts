import type { CalendarLabelDto } from '@app/shared';
import { Types } from 'mongoose';
import { CalendarLabel } from '../models/CalendarLabel';
import { AppError } from '../utils/AppError';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';

type CalendarLabelServiceDeps = { audit: Pick<AuditService, 'record'> };
type CalendarLabelCreateInput = { name: string; color?: string | undefined };
type CalendarLabelUpdateInput = { name?: string; color?: string; active?: boolean };

const DUPLICATE_MESSAGE = 'Ya tienes una etiqueta con ese nombre.';
const NOT_FOUND_MESSAGE = 'No encontramos esa etiqueta.';
const MISSING_MESSAGE = 'Esa etiqueta ya no existe.';
const ARCHIVED_MESSAGE = 'Esa etiqueta está archivada.';

const toCalendarLabelDto = (doc: {
  id: string;
  name: string;
  color: string;
  active: boolean;
  seedKey?: string | null | undefined;
}): CalendarLabelDto => ({
  id: doc.id,
  name: doc.name,
  color: doc.color,
  active: doc.active,
  // Only the labels created by seed-defaults carry a seedKey.
  isCustom: doc.seedKey == null,
});

const createCalendarLabelService = ({ audit }: CalendarLabelServiceDeps) => {
  // Only ids and field names: the name is the practitioner's own wording and stays out of the audit log.
  const record = (actor: Actor, action: string, targetId: string, after?: unknown): Promise<void> =>
    audit.record({
      actorType: 'user',
      actorId: actor.actorId,
      action: `calendar_label.${action}`,
      module: 'calendar',
      targetId,
      ip: actor.ip,
      after,
    });

  const list = async ({ includeArchived }: { includeArchived: boolean }): Promise<CalendarLabelDto[]> => {
    const docs = await CalendarLabel.find(includeArchived ? {} : { active: true }).sort({ nameKey: 1 });
    return docs.map(toCalendarLabelDto);
  };

  const create = async (input: CalendarLabelCreateInput, actor: Actor): Promise<CalendarLabelDto> => {
    try {
      const doc = await CalendarLabel.create({ name: input.name, ...(input.color !== undefined ? { color: input.color } : {}) });
      await record(actor, 'created', doc.id, { fields: input.color !== undefined ? ['name', 'color'] : ['name'] });
      return toCalendarLabelDto(doc);
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(DUPLICATE_MESSAGE, 409);
      throw error;
    }
  };

  // Loads and saves the document so the model hook keeps nameKey in step with name.
  const update = async (id: string, input: CalendarLabelUpdateInput, actor: Actor): Promise<CalendarLabelDto> => {
    const doc = Types.ObjectId.isValid(id) ? await CalendarLabel.findById(id) : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    const fields: string[] = [];
    if (input.name !== undefined) {
      doc.name = input.name;
      fields.push('name');
    }
    if (input.color !== undefined) {
      doc.color = input.color;
      fields.push('color');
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
    return toCalendarLabelDto(doc);
  };

  // Used when creating an event: a label that is gone or archived cannot be given to new events.
  const assertActive = async (id: string): Promise<void> => {
    const doc = Types.ObjectId.isValid(id) ? await CalendarLabel.findById(id).select('active') : null;
    if (!doc) throw new AppError(MISSING_MESSAGE, 400);
    if (!doc.active) throw new AppError(ARCHIVED_MESSAGE, 400);
  };

  return { list, create, update, assertActive };
};

type CalendarLabelService = ReturnType<typeof createCalendarLabelService>;

export { createCalendarLabelService };
export type { CalendarLabelService };
