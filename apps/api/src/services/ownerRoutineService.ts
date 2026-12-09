import type { OwnerRoutineDto, OwnerRoutineListDto, Weekday } from '@app/shared';
import { Types } from 'mongoose';
import { OWNER_MAX_ROUTINES } from '../config/ownerNotebook';
import { WEEKDAYS } from '../config/plans';
import { APP_TIMEZONE } from '../config/tracking';
import { OwnerRoutine } from '../models/OwnerRoutine';
import { AppError } from '../utils/AppError';
import { todayInZone } from '../utils/calendarDay';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';
import type { ExerciseInput, PlanContentBuilder } from './planContent';
import { toRoutineExercises } from './planMapper';
import type { RawExercise } from './planMapper';

type OwnerRoutineServiceDeps = {
  content: Pick<PlanContentBuilder, 'buildExercises'>;
  audit: Pick<AuditService, 'record'>;
  now?: () => Date;
};

type RoutineInput = { name?: string; weekdays?: Weekday[]; exercises?: ExerciseInput[] };
type StoredRoutine = {
  _id: Types.ObjectId;
  name: string;
  weekdays: string[];
  exercises: readonly RawExercise[];
  updatedAt: Date;
};

const NOT_FOUND_MESSAGE = 'No encontramos esa rutina.';
const LIMIT_MESSAGE = `Llegaste al máximo de ${OWNER_MAX_ROUTINES} rutinas. Borra una para agregar otra.`;

const weekdayIndex = (weekday: string): number => WEEKDAYS.indexOf(weekday as Weekday);

const toDto = (doc: StoredRoutine): OwnerRoutineDto => ({
  id: doc._id.toString(),
  name: doc.name,
  weekdays: [...doc.weekdays].sort((a, b) => weekdayIndex(a) - weekdayIndex(b)) as Weekday[],
  exercises: toRoutineExercises(doc.exercises),
  updatedAt: doc.updatedAt.toISOString(),
});

// The owner's own routines. Every query carries the user id: a routine of someone else does not exist here.
const createOwnerRoutineService = ({ content, audit, now = () => new Date() }: OwnerRoutineServiceDeps) => {
  // Only ids and the names of the fields: neither the name nor the exercises reach the audit log.
  const record = (actor: Actor, action: string, targetId: string, after?: unknown): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action: `owner_routine.${action}`, module: 'notebook', targetId, ip: actor.ip, after });

  const find = async (userId: string, routineId: string) => {
    const doc = Types.ObjectId.isValid(routineId) ? await OwnerRoutine.findOne({ _id: routineId, userId }).lean<StoredRoutine>() : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return doc;
  };

  const list = async (userId: string): Promise<OwnerRoutineListDto> => {
    const docs = await OwnerRoutine.find({ userId }).sort({ createdAt: 1, _id: 1 }).lean<StoredRoutine[]>();
    return { today: todayInZone(now(), APP_TIMEZONE), routines: docs.map(toDto) };
  };

  const get = async (userId: string, routineId: string): Promise<OwnerRoutineDto> => toDto(await find(userId, routineId));

  const create = async (userId: string, input: Required<RoutineInput> & { name: string }, actor: Actor): Promise<OwnerRoutineDto> => {
    if ((await OwnerRoutine.countDocuments({ userId })) >= OWNER_MAX_ROUTINES) throw new AppError(LIMIT_MESSAGE, 409);
    const exercises = await content.buildExercises(input.exercises);
    const doc = await OwnerRoutine.create({ userId, name: input.name, weekdays: input.weekdays, exercises });
    await record(actor, 'created', doc.id);
    return toDto(doc.toObject() as unknown as StoredRoutine);
  };

  const update = async (userId: string, routineId: string, input: RoutineInput, actor: Actor): Promise<OwnerRoutineDto> => {
    await find(userId, routineId);
    const changes = {
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.weekdays === undefined ? {} : { weekdays: input.weekdays }),
      ...(input.exercises === undefined ? {} : { exercises: await content.buildExercises(input.exercises) }),
    };
    const updated = await OwnerRoutine.findOneAndUpdate({ _id: routineId, userId }, { $set: changes }, { returnDocument: 'after' }).lean<StoredRoutine>();
    if (!updated) throw new AppError(NOT_FOUND_MESSAGE, 404);
    await record(actor, 'updated', routineId, { fields: Object.keys(changes) });
    return toDto(updated);
  };

  // A real delete. The sessions she logged keep the title they were saved with.
  const remove = async (userId: string, routineId: string, actor: Actor): Promise<void> => {
    const deleted = Types.ObjectId.isValid(routineId) ? await OwnerRoutine.findOneAndDelete({ _id: routineId, userId }) : null;
    if (!deleted) throw new AppError(NOT_FOUND_MESSAGE, 404);
    await record(actor, 'deleted', routineId);
  };

  // Whether the routine exists for this user: the log service needs the routine, not its DTO.
  const findForLog = async (userId: string, routineId: string): Promise<{ id: string; name: string; exercises: OwnerRoutineDto['exercises'] } | null> => {
    const doc = Types.ObjectId.isValid(routineId) ? await OwnerRoutine.findOne({ _id: routineId, userId }).lean<StoredRoutine>() : null;
    return doc ? { id: doc._id.toString(), name: doc.name, exercises: toRoutineExercises(doc.exercises) } : null;
  };

  return { list, get, create, update, remove, findForLog };
};

type OwnerRoutineService = ReturnType<typeof createOwnerRoutineService>;

export { createOwnerRoutineService };
export type { OwnerRoutineService, RoutineInput };
