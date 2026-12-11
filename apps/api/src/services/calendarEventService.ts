import type { CalendarEventDto, CalendarEventKind, PaginationMeta } from '@app/shared';
import { Types } from 'mongoose';
import { RANGE_MAX_DAYS, RANGE_MAX_EVENTS } from '../config/calendar';
import { EMPTY_REMINDERS } from '../config/reminders';
import { APP_TIMEZONE } from '../config/tracking';
import { CalendarEvent } from '../models/CalendarEvent';
import { Patient } from '../models/Patient';
import { AppError } from '../utils/AppError';
import { parseCalendarDay } from '../utils/calendarDay';
import { buildMeta, parseListQuery } from '../utils/listQuery';
import type { Actor } from '../utils/requestActor';
import { addCalendarDays, zonedDayStartUtc } from '../utils/zonedTime';
import type { AuditService } from './auditService';
import type { CalendarEventCodec } from './calendarEventCodec';
import { toCalendarEventDto } from './calendarEventMapper';
import { assertNotPastDay, buildAppointmentWindow, buildTaskTime } from './calendarEventTime';
import type { CalendarLabelService } from './calendarLabelService';
import { assertPatientExists, patientExists } from './measurementLookups';
import type { PortalAccessClosure } from './portalAccessClosure';

type CalendarEventServiceDeps = {
  codec: CalendarEventCodec;
  audit: Pick<AuditService, 'record'>;
  labels: Pick<CalendarLabelService, 'assertActive'>;
  // Reads Settings.defaultFeeCents (0 when there are no settings yet).
  getDefaultFeeCents: () => Promise<number>;
  // Injectable so the date limits can be tested without touching the clock.
  now?: () => Date;
  // The patient access ends with the agenda: it is sealed before an appointment goes away.
  portalAccess?: Pick<PortalAccessClosure, 'sealIfExpired'> | undefined;
};

type AppointmentCreateInput = {
  kind: 'appointment';
  patientId: string;
  labelId: string;
  startAt: string;
  endAt?: string | undefined;
  title?: string | undefined;
  notes?: string | undefined;
  feeCents?: number | undefined;
};
type TaskCreateInput = {
  kind: 'task';
  labelId: string;
  title: string;
  notes?: string | undefined;
  patientId?: string | undefined;
  date?: string | undefined;
  startAt?: string | undefined;
};
type CalendarEventCreateInput = AppointmentCreateInput | TaskCreateInput;
// kind and patientId are immutable: they are not here. Appointment dates only change by rescheduling.
type CalendarEventUpdateInput = {
  labelId?: string | undefined;
  title?: string | undefined;
  notes?: string | undefined;
  feeCents?: number | undefined;
  date?: string | undefined;
  startAt?: string | undefined;
};
type RangeQuery = { from: string; to: string; kind?: CalendarEventKind | undefined; patientId?: string | undefined };

const NOT_FOUND_MESSAGE = 'No encontramos ese evento.';
const PATIENT_NOT_FOUND = 'No encontramos a ese paciente.';
const TASK_TITLE_MESSAGE = 'Escribe un título para la tarea.';
const TASK_NO_FEE_MESSAGE = 'Las tareas no llevan monto.';
const RESCHEDULE_ONLY_MESSAGE = 'Para cambiar la fecha de una cita, reagéndala.';
const PAID_FEE_MESSAGE = 'Esta cita ya está pagada; márcala como pendiente para cambiar el monto.';
const BAD_RANGE_MESSAGE = 'Revisa las fechas: el rango es de máximo 62 días.';

const createCalendarEventService = ({ codec, audit, labels, getDefaultFeeCents, portalAccess, now = () => new Date() }: CalendarEventServiceDeps) => {
  // Only ids, kinds and field names: titles and notes stay out of the audit log.
  const record = (actor: Actor, action: string, targetId: string, after?: unknown): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action: `calendar_event.${action}`, module: 'calendar', targetId, ip: actor.ip, after });

  // Malformed ids are the same as missing ones: 404.
  const findStored = async (id: string) => {
    const doc = Types.ObjectId.isValid(id) ? await CalendarEvent.findById(id) : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return doc;
  };

  // An event left behind by a failed deletion cascade is as gone as its patient: it can only be erased.
  const findEvent = async (id: string) => {
    const doc = await findStored(id);
    if (doc.patientId && !(await patientExists(doc.patientId.toString()))) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return doc;
  };

  // One query for any number of events. A patient that no longer exists is missing from the map.
  const patientNames = async (docs: { patientId?: { toString: () => string } | null }[]): Promise<Map<string, string>> => {
    const ids = docs.flatMap((doc) => (doc.patientId ? [doc.patientId.toString()] : []));
    if (ids.length === 0) return new Map();
    const found = await Patient.find({ _id: { $in: ids } }).select('firstName lastName').lean();
    return new Map(found.map((patient) => [String(patient._id), `${patient.firstName} ${patient.lastName}`]));
  };

  type StoredEvent = Parameters<typeof toCalendarEventDto>[0] & { id: string; content: string };

  const toDto = (doc: StoredEvent, names: Map<string, string>): CalendarEventDto => {
    const name = doc.patientId ? (names.get(doc.patientId.toString()) ?? null) : null;
    return toCalendarEventDto(doc, codec.decrypt(doc.id, doc.content), name);
  };

  const present = async (doc: StoredEvent): Promise<CalendarEventDto> => toDto(doc, await patientNames([doc]));

  const ownerFields = (doc: { kind: string; patientId?: { toString: () => string } | null }) => ({
    kind: doc.kind,
    ...(doc.patientId ? { patientId: doc.patientId.toString() } : {}),
  });

  const sealPortalAccess = async (doc: { kind: string; patientId?: { toString: () => string } | null }): Promise<void> => {
    if (doc.kind === 'appointment' && doc.patientId) await portalAccess?.sealIfExpired(doc.patientId.toString());
  };

  const create = async (input: CalendarEventCreateInput, actor: Actor): Promise<CalendarEventDto> => {
    const isTask = input.kind === 'task';
    if (isTask && !input.title.trim()) throw new AppError(TASK_TITLE_MESSAGE, 400);
    const time = isTask ? buildTaskTime(input, now()) : { ...buildAppointmentWindow(input.startAt, input.endAt, now()), allDay: false };
    assertNotPastDay(time.startAt, now());
    if (input.patientId) await assertPatientExists(input.patientId);
    await labels.assertActive(input.labelId);
    const feeFields = isTask
      ? {}
      : { feeCents: input.feeCents ?? (await getDefaultFeeCents()), paymentStatus: 'pending' as const };
    // The id must exist before encrypting: the AAD binds the ciphertext to calendarEvent:<id>:content.
    const _id = new Types.ObjectId();
    const content = codec.encrypt(_id.toString(), { title: input.title ?? '', notes: input.notes ?? '' });
    const status = isTask ? 'open' : 'pending_confirmation';
    const doc = await CalendarEvent.create({
      _id,
      kind: input.kind,
      labelId: input.labelId,
      patientId: input.patientId ?? null,
      content,
      status,
      ...time,
      ...feeFields,
    });
    // The patient may have been deleted while we were inserting: do not leave an orphan behind.
    if (input.patientId && !(await Patient.exists({ _id: input.patientId }))) {
      await CalendarEvent.deleteOne({ _id });
      throw new AppError(PATIENT_NOT_FOUND, 404);
    }
    await record(actor, 'created', doc.id, ownerFields(doc));
    return present(doc);
  };

  const get = async (id: string): Promise<CalendarEventDto> => present(await findEvent(id));

  // Concurrent edits of the blob: the last one wins (single user, see TODO).
  const update = async (id: string, input: CalendarEventUpdateInput, actor: Actor): Promise<CalendarEventDto> => {
    const doc = await findEvent(id);
    const isTask = doc.kind === 'task';
    if (isTask && input.feeCents !== undefined) throw new AppError(TASK_NO_FEE_MESSAGE, 400);
    if (!isTask && (input.date !== undefined || input.startAt !== undefined)) throw new AppError(RESCHEDULE_ONLY_MESSAGE, 400);
    if (!isTask && input.feeCents !== undefined && input.feeCents !== doc.feeCents && doc.paymentStatus === 'paid') {
      throw new AppError(PAID_FEE_MESSAGE, 409);
    }
    // Only a label she is changing to must be active: an event may keep the one it already had after it is archived.
    if (input.labelId !== undefined && input.labelId !== doc.labelId.toString()) {
      await labels.assertActive(input.labelId);
      doc.labelId = new Types.ObjectId(input.labelId);
    }
    if (isTask && (input.date !== undefined || input.startAt !== undefined)) {
      const time = buildTaskTime(input, now());
      // Only a real move: sending the same time again must not repeat a notice.
      if (time.startAt.getTime() !== doc.startAt.getTime() || time.allDay !== doc.allDay) {
        assertNotPastDay(time.startAt, now());
        doc.set('reminder', { ...EMPTY_REMINDERS });
        // Written even if it was loaded empty: the job may claim a mark before this save.
        doc.markModified('reminder');
      }
      Object.assign(doc, time);
    }
    if (input.feeCents !== undefined) doc.feeCents = input.feeCents;
    if (input.title !== undefined || input.notes !== undefined) {
      const current = codec.decrypt(doc.id, doc.content);
      const title = input.title ?? current.title;
      if (isTask && !title.trim()) throw new AppError(TASK_TITLE_MESSAGE, 400);
      doc.content = codec.encrypt(doc.id, { title, notes: input.notes ?? current.notes });
    }
    await doc.save();
    const fields = (['labelId', 'title', 'notes', 'feeCents', 'date', 'startAt'] as const).filter((field) => input[field] !== undefined);
    await record(actor, 'updated', doc.id, { fields });
    return present(doc);
  };

  const remove = async (id: string, actor: Actor): Promise<void> => {
    const doc = await findStored(id);
    await sealPortalAccess(doc);
    await doc.deleteOne();
    await record(actor, 'deleted', doc.id, ownerFields(doc));
  };

  // Both days included, in calendar days of the app time zone.
  const listRange = async ({ from, to, kind, patientId }: RangeQuery): Promise<CalendarEventDto[]> => {
    if (!parseCalendarDay(from) || !parseCalendarDay(to) || from > to || addCalendarDays(from, RANGE_MAX_DAYS) < to) {
      throw new AppError(BAD_RANGE_MESSAGE, 400);
    }
    const start = zonedDayStartUtc(from, APP_TIMEZONE);
    const end = zonedDayStartUtc(addCalendarDays(to, 1), APP_TIMEZONE);
    const filter: Record<string, unknown> = { startAt: { $gte: start, $lt: end } };
    if (kind) filter.kind = kind;
    if (patientId) {
      if (!Types.ObjectId.isValid(patientId)) return [];
      filter.patientId = patientId;
    }
    const docs = await CalendarEvent.find(filter).sort({ startAt: 1, _id: 1 }).limit(RANGE_MAX_EVENTS);
    const names = await patientNames(docs);
    // Same rule as findEvent: an event whose patient is gone is not shown.
    return docs.filter((doc) => !doc.patientId || names.has(doc.patientId.toString())).map((doc) => toDto(doc, names));
  };

  const listForPatient = async (
    patientId: string,
    query: Record<string, unknown>,
  ): Promise<{ items: CalendarEventDto[]; meta: PaginationMeta }> => {
    await assertPatientExists(patientId);
    const { page, limit, skip } = parseListQuery(query, { allowedSort: ['startAt'], allowedFilters: [], defaultSort: '-startAt' });
    const [docs, total] = await Promise.all([
      CalendarEvent.find({ patientId }).sort({ startAt: -1, _id: -1 }).skip(skip).limit(limit),
      CalendarEvent.countDocuments({ patientId }),
    ]);
    const names = await patientNames(docs);
    return { items: docs.map((doc) => toDto(doc, names)), meta: buildMeta(total, page, limit) };
  };

  // Cascade step for patientService.remove.
  const purgeForPatient = async (patientId: string): Promise<void> => {
    await CalendarEvent.deleteMany({ patientId });
  };

  return { create, get, update, remove, listRange, listForPatient, purgeForPatient, findEvent, present, record, sealPortalAccess };
};

type CalendarEventService = ReturnType<typeof createCalendarEventService>;

export { createCalendarEventService };
export type { CalendarEventCreateInput, CalendarEventService, CalendarEventUpdateInput };
