import type { MeasurementDto } from '@app/shared';
import { Types } from 'mongoose';
import { Measurement } from '../models/Measurement';
import { MetricDefinition } from '../models/MetricDefinition';
import { Patient } from '../models/Patient';
import { AppError } from '../utils/AppError';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';
import type { MeasurementCodec } from './measurementCodec';
import { findOwnedMeasurement, findPatientHeight, findStoredMeasurement, parseDay } from './measurementLookups';
import { toMeasurementDto } from './measurementMapper';
import { createMeasurementReader } from './measurementReader';
import { buildValues, mergeValues, providedFields } from './measurementValues';
import type { MeasurementCreateInput, MeasurementUpdateInput } from './measurementValues';
import type { MetricDefinitionService } from './metricDefinitionService';

type MeasurementServiceDeps = {
  codec: MeasurementCodec;
  audit: Pick<AuditService, 'record'>;
  metrics: Pick<MetricDefinitionService, 'catalog'>;
};

const DUPLICATE_DAY_MESSAGE = 'Ya hay un registro de ese día; edítalo.';
const METRIC_MISSING_MESSAGE = 'Alguna métrica ya no existe.';
const PATIENT_NOT_FOUND = 'No encontramos a ese paciente.';

const createMeasurementService = ({ codec, audit, metrics }: MeasurementServiceDeps) => {
  const reader = createMeasurementReader({ codec, metrics });

  const record = (actor: Actor, action: string, targetId: string, after?: unknown): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action, module: 'tracking', targetId, ip: actor.ip, after });

  const assertCustomMetricsExist = async (custom: { definitionId: string }[] | null | undefined): Promise<void> => {
    const ids = [...new Set((custom ?? []).map((entry) => entry.definitionId))];
    if (ids.length === 0) return;
    const valid = ids.every((id) => Types.ObjectId.isValid(id));
    if (!valid || (await MetricDefinition.countDocuments({ _id: { $in: ids } })) !== ids.length) {
      throw new AppError(METRIC_MISSING_MESSAGE, 400);
    }
  };

  const create = async (patientId: string, input: MeasurementCreateInput, actor: Actor): Promise<MeasurementDto> => {
    const heightCm = await findPatientHeight(patientId);
    const date = parseDay(input.date);
    await assertCustomMetricsExist(input.custom);
    const values = buildValues(input, heightCm);
    // The id must exist before encrypting: the AAD binds the ciphertext to measurement:<id>:data.
    const _id = new Types.ObjectId();
    let doc;
    try {
      doc = await Measurement.create({ _id, patientId, date, data: codec.encrypt(_id.toString(), values) });
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(DUPLICATE_DAY_MESSAGE, 409);
      throw error;
    }
    // The patient may have been deleted while we were inserting: do not leave an orphan behind.
    if (!(await Patient.exists({ _id: patientId }))) {
      await Measurement.deleteOne({ _id });
      throw new AppError(PATIENT_NOT_FOUND, 404);
    }
    await record(actor, 'measurement.created', doc.id, { patientId, fields: providedFields(input) });
    return toMeasurementDto(doc, values);
  };

  // Concurrent edits of the same record: the last one wins (single user, accepted and documented in TODO).
  const update = async (patientId: string, measurementId: string, input: MeasurementUpdateInput, actor: Actor): Promise<MeasurementDto> => {
    const doc = await findOwnedMeasurement(patientId, measurementId);
    await assertCustomMetricsExist(input.custom);
    const values = mergeValues(codec.decrypt(doc.id, doc.data), input);
    doc.data = codec.encrypt(doc.id, values);
    if (input.date !== undefined) doc.date = parseDay(input.date);
    try {
      await doc.save();
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(DUPLICATE_DAY_MESSAGE, 409);
      throw error;
    }
    await record(actor, 'measurement.updated', doc.id, { patientId, fields: providedFields(input) });
    return toMeasurementDto(doc, values);
  };

  const remove = async (patientId: string, measurementId: string, actor: Actor): Promise<void> => {
    const doc = await findStoredMeasurement(patientId, measurementId);
    await doc.deleteOne();
    await record(actor, 'measurement.deleted', doc.id, { patientId });
  };

  // Cascade step for patientService.remove.
  const purgeForPatient = async (patientId: string): Promise<void> => {
    await Measurement.deleteMany({ patientId });
  };

  return { ...reader, create, update, remove, purgeForPatient };
};

type MeasurementService = ReturnType<typeof createMeasurementService>;

export { createMeasurementService };
export type { MeasurementService };
