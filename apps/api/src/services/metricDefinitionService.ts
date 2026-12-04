import type { MetricCatalogDto, MetricDefinitionDto } from '@app/shared';
import { Types } from 'mongoose';
import { BUILTIN_METRICS } from '../config/tracking';
import { MetricDefinition } from '../models/MetricDefinition';
import { AppError } from '../utils/AppError';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';

type MetricDefinitionServiceDeps = { audit: Pick<AuditService, 'record'> };
type MetricDefinitionCreateInput = { label: string; unit: string };
// The unit is immutable: it is not part of the update input.
type MetricDefinitionUpdateInput = { label?: string; active?: boolean };

const NOT_FOUND_MESSAGE = 'No encontramos esa métrica.';
const DUPLICATE_MESSAGE = 'Ya tienes una métrica con ese nombre.';

const toDto = (doc: { id: string; label: string; unit: string; active: boolean }): MetricDefinitionDto => ({
  id: doc.id,
  label: doc.label,
  unit: doc.unit,
  active: doc.active,
});

const createMetricDefinitionService = ({ audit }: MetricDefinitionServiceDeps) => {
  // Only ids and field names: the label is the user's own wording and stays out of the audit log.
  const record = (actor: Actor, action: string, targetId: string, after?: unknown): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action, module: 'tracking', targetId, ip: actor.ip, after });

  const catalog = async ({ includeArchived }: { includeArchived: boolean }): Promise<MetricCatalogDto> => {
    const docs = await MetricDefinition.find(includeArchived ? {} : { active: true }).sort({ labelKey: 1 });
    return {
      builtin: BUILTIN_METRICS.map(({ key, label, unit, computed }) => ({ key, label, unit, computed: computed === true })),
      custom: docs.map(toDto),
    };
  };

  const create = async (input: MetricDefinitionCreateInput, actor: Actor): Promise<MetricDefinitionDto> => {
    try {
      const doc = await MetricDefinition.create({ label: input.label, unit: input.unit });
      await record(actor, 'metric_definition.created', doc.id);
      return toDto(doc);
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(DUPLICATE_MESSAGE, 409);
      throw error;
    }
  };

  // Loads and saves the document so the model hook keeps labelKey in step with label.
  const update = async (id: string, input: MetricDefinitionUpdateInput, actor: Actor): Promise<MetricDefinitionDto> => {
    const doc = Types.ObjectId.isValid(id) ? await MetricDefinition.findById(id) : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    const fields: string[] = [];
    if (input.label !== undefined) {
      doc.label = input.label;
      fields.push('label');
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
    await record(actor, 'metric_definition.updated', doc.id, { fields });
    return toDto(doc);
  };

  return { catalog, create, update };
};

type MetricDefinitionService = ReturnType<typeof createMetricDefinitionService>;

export { createMetricDefinitionService };
export type { MetricDefinitionCreateInput, MetricDefinitionService, MetricDefinitionUpdateInput };
