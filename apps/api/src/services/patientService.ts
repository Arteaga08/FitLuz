import type { PatientDetail, PatientSex, PatientStatus, PatientSummary, PaginationMeta } from '@app/shared';
import { Types } from 'mongoose';
import type { Logger } from '../config/logger';
import { Patient } from '../models/Patient';
import { Tag } from '../models/Tag';
import { AppError } from '../utils/AppError';
import type { FieldCipher } from '../utils/fieldCipher';
import { buildMeta, parseListQuery } from '../utils/listQuery';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';
import { CLINICAL_FIELDS, createClinicalCodec } from './clinicalCodec';
import type { ClinicalInput } from './clinicalCodec';
import { toPatientDetail, toPatientSummary } from './patientMapper';
import { buildPatientFilter } from './patientListQuery';
import type { PortalAccessClosure } from './portalAccessClosure';

type PatientServiceDeps = {
  cipher: FieldCipher;
  audit: Pick<AuditService, 'record'>;
  logger: Pick<Logger, 'error'>;
  currentNoticeVersion: () => Promise<number | null>;
  // Cleanup steps that run after a patient is deleted (consent link, measurements, ...). Each one is isolated.
  cascades: ReadonlyArray<PatientCascade>;
  portalAccess?: Pick<PortalAccessClosure, 'close'> | undefined;
};

type PatientCascade = { name: string; run: (patientId: string) => Promise<void> };

type PatientInput = ClinicalInput & {
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string | null;
  birthDate?: Date;
  sex?: PatientSex;
  heightCm?: number;
  goal?: string;
  tagIds?: string[];
};

type PatientList = { items: PatientSummary[]; meta: PaginationMeta };

const NOT_FOUND_MESSAGE = 'No encontramos a ese paciente.';
const TAGS_MISSING_MESSAGE = 'Alguna etiqueta ya no existe.';
const NOT_INACTIVE_MESSAGE = 'Para eliminar a un paciente primero márcalo como inactivo.';
const PLAIN_FIELDS = ['firstName', 'lastName', 'phone', 'birthDate', 'sex', 'heightCm', 'goal'] as const;
const WITH_CLINICAL = CLINICAL_FIELDS.map((field) => `+${field}`).join(' ');

const createPatientService = ({ cipher, audit, logger, currentNoticeVersion, cascades, portalAccess }: PatientServiceDeps) => {
  const codec = createClinicalCodec({ cipher, logger });

  const record = (actor: Actor, action: string, targetId: string, after?: unknown): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action, module: 'patients', targetId, ip: actor.ip, after });

  // Malformed ids are the same as missing ones: 404, never 400 or 403.
  const findDetailDoc = async (id: string) => {
    const doc = Types.ObjectId.isValid(id) ? await Patient.findById(id).select(WITH_CLINICAL) : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return doc;
  };

  const toDetail = async (doc: Awaited<ReturnType<typeof findDetailDoc>>): Promise<PatientDetail> =>
    toPatientDetail(doc, codec.decryptFields(doc.id, doc.toObject()), await currentNoticeVersion());

  const resolveTagIds = async (tagIds: string[]): Promise<string[]> => {
    const unique = [...new Set(tagIds)];
    if (unique.length > 0 && (await Tag.countDocuments({ _id: { $in: unique } })) !== unique.length) {
      throw new AppError(TAGS_MISSING_MESSAGE, 400);
    }
    return unique;
  };

  const create = async (input: PatientInput, actor: Actor): Promise<PatientDetail> => {
    // The id must exist before encrypting: the AAD binds each ciphertext to patient:<id>:<field>.
    const _id = new Types.ObjectId();
    const { set } = codec.encryptFields(_id.toString(), input);
    const tagIds = await resolveTagIds(input.tagIds ?? []);
    await Patient.create({
      _id,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      birthDate: input.birthDate,
      sex: input.sex,
      heightCm: input.heightCm,
      goal: input.goal,
      tagIds,
      ...(input.email ? { email: input.email } : {}),
      ...set,
    });
    await record(actor, 'patient.created', _id.toString());
    return toDetail(await findDetailDoc(_id.toString()));
  };

  const get = async (id: string): Promise<PatientDetail> => toDetail(await findDetailDoc(id));

  // Loads and saves the document so validation and the searchName hook always run.
  const update = async (id: string, input: PatientInput, actor: Actor): Promise<PatientDetail> => {
    const doc = await findDetailDoc(id);
    const changed: string[] = [];
    for (const field of PLAIN_FIELDS) {
      if (input[field] !== undefined) {
        doc.set(field, input[field]);
        changed.push(field);
      }
    }
    if (input.email !== undefined) {
      doc.set('email', input.email || undefined);
      changed.push('email');
    }
    if (input.tagIds !== undefined) {
      doc.set('tagIds', await resolveTagIds(input.tagIds));
      changed.push('tagIds');
    }
    // The canonical id (doc.id), never the raw URL value: the AAD must match what get() decrypts with.
    const { set, unset } = codec.encryptFields(doc.id, input);
    for (const [field, payload] of Object.entries(set)) doc.set(field, payload);
    for (const field of unset) doc.set(field, undefined);
    changed.push(...Object.keys(set), ...unset);
    await doc.save();
    await record(actor, 'patient.updated', doc.id, { fields: changed });
    return toDetail(await findDetailDoc(doc.id));
  };

  const setStatus = async (id: string, status: PatientStatus, actor: Actor): Promise<PatientDetail> => {
    if (!Types.ObjectId.isValid(id)) throw new AppError(NOT_FOUND_MESSAGE, 404);
    // Reactivating never returns an old access: it is closed first, so a failure leaves the patient inactive.
    if (status === 'active' && (await Patient.exists({ _id: id, status: 'inactive' }))) {
      await portalAccess?.close(id, 'patient_inactive');
    }
    if (!(await Patient.findByIdAndUpdate(id, { status }))) throw new AppError(NOT_FOUND_MESSAGE, 404);
    if (status === 'inactive') await portalAccess?.close(id, 'patient_inactive');
    await record(actor, 'patient.status_changed', id, { status });
    return toDetail(await findDetailDoc(id));
  };

  const list = async (query: Record<string, unknown>): Promise<PatientList> => {
    const parsed = parseListQuery(query, {
      allowedSort: ['lastName', 'createdAt'],
      allowedFilters: ['status', 'tagId'],
      defaultSort: 'lastName',
    });
    const filter = buildPatientFilter(parsed);
    const [rows, total, version] = await Promise.all([
      // The clinical fields are select:false, so they are never read here.
      Patient.find(filter).sort({ ...parsed.sort, _id: 1 }).skip(parsed.skip).limit(parsed.limit).lean(),
      Patient.countDocuments(filter),
      currentNoticeVersion(),
    ]);
    return {
      items: rows.map((row) => toPatientSummary(row, version)),
      meta: buildMeta(total, parsed.page, parsed.limit),
    };
  };

  // allSettled: a failing step never stops the others nor the response. Only ids and step names are logged.
  const runCascades = async (patientId: string, actor: Actor): Promise<void> => {
    const results = await Promise.allSettled(cascades.map(({ run }) => run(patientId)));
    const failed = cascades.filter((_, index) => results[index]?.status === 'rejected').map(({ name }) => name);
    for (const step of failed) logger.error({ patientId, step }, 'Patient cascade step failed');
    if (failed.length > 0) await record(actor, 'patient.cascade_failed', patientId, { steps: failed });
  };

  // Irreversible (ARCO cancellation). Only inactive patients; Consent records stay as legal evidence.
  const remove = async (id: string, actor: Actor): Promise<void> => {
    const deleted = Types.ObjectId.isValid(id) ? await Patient.findOneAndDelete({ _id: id, status: 'inactive' }) : null;
    if (!deleted) {
      const exists = Types.ObjectId.isValid(id) && (await Patient.exists({ _id: id }));
      throw new AppError(exists ? NOT_INACTIVE_MESSAGE : NOT_FOUND_MESSAGE, exists ? 409 : 404);
    }
    // The deletion is audited first: it is the fact that matters, whatever happens to the cleanup.
    await record(actor, 'patient.deleted', deleted.id);
    await runCascades(deleted.id, actor);
  };

  return { create, get, update, setStatus, list, remove };
};

type PatientService = ReturnType<typeof createPatientService>;

export { createPatientService };
export type { PatientCascade, PatientInput, PatientList, PatientService };
