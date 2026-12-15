import type { ExerciseMeasure, PortalTraining, SetType, WorkoutLogDto } from '@app/shared';
import { Types } from 'mongoose';
import { APP_TIMEZONE } from '../config/tracking';
import {
  WORKOUT_EDITABLE_DAYS,
  WORKOUT_OWNER_DEFAULT_DAYS,
  WORKOUT_OWNER_MAX_DAYS,
  WORKOUT_PATIENT_VISIBLE_DAYS,
} from '../config/workoutLog';
import { Patient } from '../models/Patient';
import { WorkoutLog } from '../models/WorkoutLog';
import { AppError } from '../utils/AppError';
import { formatCalendarDay, parseCalendarDay, todayInZone } from '../utils/calendarDay';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import type { Actor } from '../utils/requestActor';
import { addCalendarDays } from '../utils/zonedTime';
import type { AuditService } from './auditService';
import { assertPatientExists } from './measurementLookups';
import { applyComments, mergePatientExercises, publicContent } from './workoutContent';
import type { CommentInput, PatientExerciseInput } from './workoutContent';
import type { StoredWorkoutContent, WorkoutLogCodec } from './workoutLogCodec';
import { createWorkoutHistory } from './workoutHistory';
import type { OpenedLog } from './workoutHistory';
import { summarizeTraining } from './workoutProgress';
import type { WorkoutSessionLookup } from './workoutSessionLookup';
import type { WorkoutVideoReader } from './workoutVideoReader';

type WorkoutLogServiceDeps = {
  codec: WorkoutLogCodec;
  sessions: WorkoutSessionLookup;
  videos: Pick<WorkoutVideoReader, 'listForLogs' | 'entryIdsWithVideo'>;
  audit: Pick<AuditService, 'record'>;
  now?: () => Date;
};

type SaveInput = { version: number; exercises: PatientExerciseInput[] };
type CommentsInput = { version: number; comments: CommentInput[] };
type RangeInput = { from?: string | undefined; to?: string | undefined };
type StoredLog = {
  _id: Types.ObjectId;
  planId: Types.ObjectId;
  date: Date;
  sessionDay: Date;
  version: number;
  data: string;
  createdAt: Date;
  updatedAt: Date;
};

const NOT_FOUND_MESSAGE = 'No encontramos ese registro.';
const PATIENT_NOT_FOUND_MESSAGE = 'No encontramos a ese paciente.';
const CHANGED_MESSAGE = 'La libreta cambió mientras la editabas; recarga e intenta de nuevo.';
const BAD_DAY_MESSAGE = 'Esa fecha no es válida.';
const NOT_EDITABLE_MESSAGE = 'Solo puedes registrar o corregir los últimos 7 días.';
const NOT_VISIBLE_MESSAGE = 'Solo puedes ver los últimos 30 días.';
const NO_SESSION_MESSAGE = 'Ese día no tiene una rutina para registrar.';
const VIDEO_REMOVED_MESSAGE = 'No puedes quitar un ejercicio que tiene video. Bórralo primero.';
const BAD_RANGE_MESSAGE = 'Revisa las fechas: el rango es de máximo 92 días.';

const createWorkoutLogService = ({ codec, sessions, videos, audit, now = () => new Date() }: WorkoutLogServiceDeps) => {
  const today = (): string => todayInZone(now(), APP_TIMEZONE);
  // First day of a window of n calendar days that ends today.
  const firstOfLast = (days: number): string => addCalendarDays(today(), 1 - days);

  const parseDay = (day: string): Date => {
    const parsed = parseCalendarDay(day);
    if (!parsed) throw new AppError(BAD_DAY_MESSAGE, 400);
    return parsed;
  };

  const decryptDoc = (doc: StoredLog): StoredWorkoutContent => codec.decrypt(doc._id.toString(), doc.data);

  const history = createWorkoutHistory({ codec });

  // Oldest first, as given. Progress and totals are not stored: they are worked out on every read.
  const buildDtos = async (patientId: string, logs: readonly OpenedLog<StoredLog>[]): Promise<WorkoutLogDto[]> => {
    const videosByLog = await videos.listForLogs(patientId, logs.map(({ doc }) => doc._id.toString()));
    return (await history.summarize(patientId, logs)).map(({ doc, content, startedAt, finishedAt, summary }) => ({
      id: doc._id.toString(),
      date: formatCalendarDay(doc.date),
      sessionDay: formatCalendarDay(doc.sessionDay),
      version: doc.version,
      updatedAt: doc.updatedAt.toISOString(),
      ...publicContent(content),
      startedAt,
      finishedAt,
      summary,
      videos: videosByLog.get(doc._id.toString()) ?? [],
    }));
  };

  const toDto = async (patientId: string, doc: StoredLog): Promise<WorkoutLogDto> =>
    (await buildDtos(patientId, [{ doc, content: decryptDoc(doc) }]))[0] as WorkoutLogDto;

  const findBySession = (patientId: string, date: Date, sessionDay: Date) =>
    WorkoutLog.findOne({ patientId, date, sessionDay }).select('+data').lean<StoredLog>();

  const findDocs = (patientId: string, from: string, to: string) =>
    WorkoutLog.find({ patientId, date: { $gte: parseDay(from), $lte: parseDay(to) } })
      .sort({ date: 1, createdAt: 1 })
      .select('+data')
      .lean<StoredLog[]>();

  // Newest first.
  const findRange = async (patientId: string, from: string, to: string): Promise<WorkoutLogDto[]> => {
    const docs = await findDocs(patientId, from, to);
    return (await buildDtos(patientId, docs.map((doc) => ({ doc, content: decryptDoc(doc) })))).reverse();
  };

  // The version in the filter is the lock: of two writers only the first one matches.
  const writeIfUnchanged = async (id: Types.ObjectId, version: number, changes: Record<string, unknown>): Promise<StoredLog> => {
    const updated = await WorkoutLog.findOneAndUpdate(
      { _id: id, version },
      { $set: changes, $inc: { version: 1 } },
      { returnDocument: 'after' },
    )
      .select('+data')
      .lean<StoredLog>();
    if (!updated) throw new AppError(CHANGED_MESSAGE, 409);
    return updated;
  };

  const getForPatient = async (patientId: string, day: string, sessionDay: string): Promise<WorkoutLogDto | null> => {
    const date = parseDay(day);
    const session = parseDay(sessionDay);
    if (day < firstOfLast(WORKOUT_PATIENT_VISIBLE_DAYS)) throw new AppError(NOT_VISIBLE_MESSAGE, 400);
    const doc = await findBySession(patientId, date, session);
    return doc ? toDto(patientId, doc) : null;
  };

  // Asking for more than the visible window is clipped to it, not refused.
  const listForPatient = (patientId: string, { from, to }: RangeInput): Promise<WorkoutLogDto[]> => {
    const first = firstOfLast(WORKOUT_PATIENT_VISIBLE_DAYS);
    return findRange(patientId, from && from > first ? from : first, to && to < today() ? to : today());
  };

  // An exercise with a video stays: the patient deletes the video first.
  const assertNoVideoRemoved = async (
    patientId: string,
    logId: string,
    before: readonly { id: string }[],
    after: readonly { id: string }[],
  ): Promise<void> => {
    const kept = new Set(after.map((exercise) => exercise.id));
    const removed = before.filter((exercise) => !kept.has(exercise.id));
    if (removed.length === 0) return;
    const withVideo = await videos.entryIdsWithVideo(patientId, logId);
    if (removed.some((exercise) => withVideo.has(exercise.id))) throw new AppError(VIDEO_REMOVED_MESSAGE, 400);
  };

  const saveByPatient = async (patientId: string, day: string, sessionDay: string, input: SaveInput): Promise<WorkoutLogDto> => {
    const date = parseDay(day);
    if (day < firstOfLast(WORKOUT_EDITABLE_DAYS) || day > today()) throw new AppError(NOT_EDITABLE_MESSAGE, 400);
    const sessionDate = parseDay(sessionDay);
    const existing = await findBySession(patientId, date, sessionDate);
    if ((existing?.version ?? 0) !== input.version) throw new AppError(CHANGED_MESSAGE, 409);

    const stored = existing ? codec.decrypt(existing._id.toString(), existing.data) : null;
    const session = await sessions.find(patientId, date, sessionDay);
    // A correction keeps the plan and title it was logged with, whatever happened to the plan since.
    const origin = existing
      ? { planId: existing.planId.toString(), title: stored!.sessionTitle }
      : session && { planId: session.planId, title: session.title };
    if (!origin) throw new AppError(NO_SESSION_MESSAGE, 400);

    const names = new Map([
      ...(session?.planId === origin.planId ? session.names : []),
      ...(stored?.exercises.map((exercise) => [exercise.exerciseId, exercise.nameSnapshot] as const) ?? []),
    ]);
    // What the plan asks for decides the type of each set. If the plan changed since, the sets already logged speak.
    const sessionTypes = session?.planId === origin.planId ? session.series : new Map<string, SetType[]>();
    const planTypes = new Map<string, readonly SetType[]>([
      ...(stored?.exercises.map(
        (exercise) => [exercise.exerciseId, exercise.sets.filter((set) => !set.extra).map((set) => set.type)] as const,
      ) ?? []),
      ...sessionTypes,
    ]);
    const measures = session?.planId === origin.planId ? session.measures : new Map<string, ExerciseMeasure>();
    // A tick is stamped only when the log is saved on its own day.
    const stampAt = day === today() ? now().toISOString() : null;
    const content = {
      sessionTitle: origin.title,
      exercises: mergePatientExercises(input.exercises, names, stored?.exercises ?? [], { planTypes, measures, stampAt }),
    };
    if (existing && stored) await assertNoVideoRemoved(patientId, existing._id.toString(), stored.exercises, content.exercises);
    const changes = { planId: origin.planId, sessionDay: sessionDate };

    if (existing) {
      const data = codec.encrypt(existing._id.toString(), content);
      return toDto(patientId, await writeIfUnchanged(existing._id, input.version, { ...changes, data }));
    }
    // The id must exist before encrypting: the AAD binds the ciphertext to it.
    const _id = new Types.ObjectId();
    try {
      await WorkoutLog.create({ _id, patientId, date, ...changes, version: 1, data: codec.encrypt(_id.toString(), content) });
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(CHANGED_MESSAGE, 409);
      throw error;
    }
    // The patient may have been deleted while we were inserting: do not leave an orphan behind.
    if (!(await Patient.exists({ _id: patientId }))) {
      await WorkoutLog.deleteOne({ _id });
      throw new AppError(PATIENT_NOT_FOUND_MESSAGE, 404);
    }
    return toDto(patientId, (await findBySession(patientId, date, sessionDate)) as StoredLog);
  };

  // "Mi resumen": the same days the patient can see. A log that cannot be opened is left out, not an error.
  const trainingStatsForPatient = async (patientId: string): Promise<PortalTraining> => {
    const from = firstOfLast(WORKOUT_PATIENT_VISIBLE_DAYS);
    const to = today();
    const logs = (await findDocs(patientId, from, to)).flatMap((doc) => {
      const content = history.openIfReadable(doc);
      return content ? [{ doc, content }] : [];
    });
    return { from, to, ...summarizeTraining(await history.summarize(patientId, logs)) };
  };

  const listForOwner = async (patientId: string, { from, to }: RangeInput): Promise<WorkoutLogDto[]> => {
    await assertPatientExists(patientId);
    const last = to ?? today();
    parseDay(last);
    const first = from ?? addCalendarDays(last, 1 - WORKOUT_OWNER_DEFAULT_DAYS);
    parseDay(first);
    if (first > last || addCalendarDays(first, WORKOUT_OWNER_MAX_DAYS - 1) < last) throw new AppError(BAD_RANGE_MESSAGE, 400);
    return findRange(patientId, first, last);
  };

  // The patient id is part of the filter: a log of someone else does not exist here.
  const findOfPatient = async (patientId: string, logId: string): Promise<StoredLog> => {
    await assertPatientExists(patientId);
    const doc = Types.ObjectId.isValid(logId)
      ? await WorkoutLog.findOne({ _id: logId, patientId }).select('+data').lean<StoredLog>()
      : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return doc;
  };

  const getForOwner = async (patientId: string, logId: string): Promise<WorkoutLogDto> =>
    toDto(patientId, await findOfPatient(patientId, logId));

  const commentByOwner = async (patientId: string, logId: string, input: CommentsInput, actor: Actor): Promise<WorkoutLogDto> => {
    const doc = await findOfPatient(patientId, logId);
    if (doc.version !== input.version) throw new AppError(CHANGED_MESSAGE, 409);
    const content = applyComments(codec.decrypt(logId, doc.data), input.comments);
    const updated = await writeIfUnchanged(doc._id, input.version, { data: codec.encrypt(logId, content) });
    // Never the text: only that she commented, on which day and how many.
    await audit.record({
      actorType: 'user',
      actorId: actor.actorId,
      action: 'workout_log.commented',
      module: 'workouts',
      targetId: logId,
      ip: actor.ip,
      after: { date: formatCalendarDay(doc.date), count: input.comments.length },
    });
    return toDto(patientId, updated);
  };

  // Cascade step for patientService.remove.
  const purgeForPatient = async (patientId: string): Promise<void> => {
    await WorkoutLog.deleteMany({ patientId });
  };

  return {
    getForPatient,
    listForPatient,
    saveByPatient,
    trainingStatsForPatient,
    listForOwner,
    getForOwner,
    commentByOwner,
    purgeForPatient,
  };
};

type WorkoutLogService = ReturnType<typeof createWorkoutLogService>;

export { createWorkoutLogService };
export type { CommentsInput, RangeInput, SaveInput, WorkoutLogService };
