import type { ExerciseMeasure, OwnerWorkoutLogDto } from '@app/shared';
import { Types } from 'mongoose';
import { APP_TIMEZONE } from '../config/tracking';
import { WORKOUT_EDITABLE_DAYS, WORKOUT_OWNER_DEFAULT_DAYS, WORKOUT_OWNER_MAX_DAYS } from '../config/workoutLog';
import { OwnerWorkoutLog } from '../models/OwnerWorkoutLog';
import { AppError } from '../utils/AppError';
import { formatCalendarDay, parseCalendarDay, todayInZone } from '../utils/calendarDay';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import { addCalendarDays } from '../utils/zonedTime';
import type { ExerciseService } from './exerciseService';
import type { OwnerRoutineService } from './ownerRoutineService';
import { doneExerciseIds, mergeOwnerExercises, publicOwnerContent } from './ownerWorkoutContent';
import type { OwnerExerciseInput } from './ownerWorkoutContent';
import type { OwnerWorkoutLogCodec, StoredOwnerContent } from './ownerWorkoutLogCodec';
import { pairedEntry, summarizeOwnerWorkout } from './workoutProgress';
import type { StoredWorkoutExercise } from './workoutLogCodec';

type OwnerWorkoutLogServiceDeps = {
  codec: OwnerWorkoutLogCodec;
  routines: Pick<OwnerRoutineService, 'findForLog'>;
  exercises: Pick<ExerciseService, 'snapshotsByIds'>;
  now?: () => Date;
};

type OwnerSaveInput = { version: number; exercises: OwnerExerciseInput[] };
type RangeInput = { from?: string | undefined; to?: string | undefined };
type StoredLog = {
  _id: Types.ObjectId;
  routineId: Types.ObjectId;
  date: Date;
  version: number;
  exerciseIds: Types.ObjectId[];
  data: string;
  createdAt: Date;
  updatedAt: Date;
};

const NOT_FOUND_MESSAGE = 'No encontramos ese registro.';
const ROUTINE_NOT_FOUND_MESSAGE = 'No encontramos esa rutina.';
const CHANGED_MESSAGE = 'La libreta cambió mientras la editabas; recarga e intenta de nuevo.';
const BAD_DAY_MESSAGE = 'Esa fecha no es válida.';
const NOT_EDITABLE_MESSAGE = 'Solo puedes registrar o corregir los últimos 7 días.';
const BAD_RANGE_MESSAGE = 'Revisa las fechas: el rango es de máximo 92 días.';

// Oldest first; two logs of the same day go in the order they were created.
const byAge = (a: StoredLog, b: StoredLog): number => a.date.getTime() - b.date.getTime() || a.createdAt.getTime() - b.createdAt.getTime();

// The owner's own notebook. Every query carries the user id, so nobody else's log can be read, changed or compared with.
const createOwnerWorkoutLogService = ({ codec, routines, exercises, now = () => new Date() }: OwnerWorkoutLogServiceDeps) => {
  const today = (): string => todayInZone(now(), APP_TIMEZONE);

  const parseDay = (day: string): Date => {
    const parsed = parseCalendarDay(day);
    if (!parsed) throw new AppError(BAD_DAY_MESSAGE, 400);
    return parsed;
  };

  const decryptDoc = (doc: StoredLog): StoredOwnerContent => codec.decrypt(doc._id.toString(), doc.data);

  // The last log, before the given one, where she did at least one set of the exercise, in any routine. One that cannot
  // be opened only costs the comparison.
  const findLastTime = async (userId: string, exerciseId: string, before: StoredLog): Promise<StoredOwnerContent | null> => {
    const doc = await OwnerWorkoutLog.findOne({
      userId,
      exerciseIds: exerciseId,
      $or: [{ date: { $lt: before.date } }, { date: before.date, createdAt: { $lt: before.createdAt } }],
    })
      .sort({ date: -1, createdAt: -1 })
      .select('+data')
      .lean<StoredLog>();
    if (!doc) return null;
    try {
      return decryptDoc(doc);
    } catch (error) {
      if (error instanceof AppError) return null;
      throw error;
    }
  };

  // For each exercise of each log (in the order given), the entry of that exercise from the last time she did it. The
  // logs given must be every log between the oldest and the newest of them: the last time is looked for among them
  // first, and only what is older than all of them is asked to the database, once per exercise.
  const buildDtos = async (userId: string, docs: StoredLog[]): Promise<OwnerWorkoutLogDto[]> => {
    const ordered = [...docs].sort(byAge);
    const oldest = ordered[0];
    if (!oldest) return [];
    const lastSeen = new Map<string, StoredOwnerContent>();
    const older = new Map<string, StoredOwnerContent | null>();
    const dtos = new Map<string, OwnerWorkoutLogDto>();

    for (const doc of ordered) {
      const content = decryptDoc(doc);
      const planned = content.exercises.filter((exercise) => !exercise.extra);
      const entries: (StoredWorkoutExercise | undefined)[] = [];
      for (const exercise of content.exercises) {
        if (exercise.extra) {
          entries.push(undefined);
          continue;
        }
        const { exerciseId } = exercise;
        let last = lastSeen.get(exerciseId) ?? older.get(exerciseId);
        if (last === undefined) {
          last = await findLastTime(userId, exerciseId, oldest);
          older.set(exerciseId, last);
        }
        const previousPlanned = last?.exercises.filter((entry) => !entry.extra) ?? [];
        entries.push(pairedEntry(previousPlanned, planned, planned.indexOf(exercise)));
      }
      for (const exerciseId of doc.exerciseIds) lastSeen.set(exerciseId.toString(), content);

      const { startedAt, finishedAt, summary } = summarizeOwnerWorkout(content, entries);
      dtos.set(doc._id.toString(), {
        id: doc._id.toString(),
        routineId: doc.routineId.toString(),
        date: formatCalendarDay(doc.date),
        version: doc.version,
        updatedAt: doc.updatedAt.toISOString(),
        ...publicOwnerContent(content),
        startedAt,
        finishedAt,
        summary,
      });
    }
    return docs.map((doc) => dtos.get(doc._id.toString()) as OwnerWorkoutLogDto);
  };

  const toDto = async (userId: string, doc: StoredLog): Promise<OwnerWorkoutLogDto> =>
    (await buildDtos(userId, [doc]))[0] as OwnerWorkoutLogDto;

  const findByRoutineDay = (userId: string, routineId: string, date: Date) =>
    OwnerWorkoutLog.findOne({ userId, routineId, date }).select('+data').lean<StoredLog>();

  const getByRoutineDay = async (userId: string, routineId: string, day: string): Promise<OwnerWorkoutLogDto | null> => {
    const doc = await findByRoutineDay(userId, routineId, parseDay(day));
    return doc ? toDto(userId, doc) : null;
  };

  // The version in the filter is the lock: of two writers only the first one matches.
  const writeIfUnchanged = async (userId: string, id: Types.ObjectId, version: number, changes: Record<string, unknown>): Promise<StoredLog> => {
    const updated = await OwnerWorkoutLog.findOneAndUpdate(
      { _id: id, userId, version },
      { $set: changes, $inc: { version: 1 } },
      { returnDocument: 'after' },
    )
      .select('+data')
      .lean<StoredLog>();
    if (!updated) throw new AppError(CHANGED_MESSAGE, 409);
    return updated;
  };

  const save = async (userId: string, routineId: string, day: string, input: OwnerSaveInput): Promise<OwnerWorkoutLogDto> => {
    const date = parseDay(day);
    if (day < addCalendarDays(today(), 1 - WORKOUT_EDITABLE_DAYS) || day > today()) throw new AppError(NOT_EDITABLE_MESSAGE, 400);
    const existing = await findByRoutineDay(userId, routineId, date);
    const routine = await routines.findForLog(userId, routineId);
    // A routine that is gone keeps its logs open to correction, but nothing new can be logged under it.
    if (!existing && !routine) throw new AppError(ROUTINE_NOT_FOUND_MESSAGE, 404);
    if ((existing?.version ?? 0) !== input.version) throw new AppError(CHANGED_MESSAGE, 409);

    const stored = existing ? decryptDoc(existing) : null;
    // Names she already has: the routine's and the log's. Only an exercise in neither is asked to the library.
    const names = new Map(
      [...(routine?.exercises ?? []), ...(stored?.exercises ?? [])].map((exercise) => [exercise.exerciseId, exercise.nameSnapshot]),
    );
    const measures = new Map<string, ExerciseMeasure>();
    const added = [...new Set(input.exercises.map((exercise) => exercise.exerciseId).filter((id) => !names.has(id)))];
    if (added.length > 0) {
      for (const [id, snapshot] of await exercises.snapshotsByIds(added)) {
        names.set(id, snapshot.name);
        measures.set(id, snapshot.measure);
      }
    }
    // A tick is stamped only when the log is saved on its own day.
    const stampAt = day === today() ? now().toISOString() : null;
    const content: StoredOwnerContent = {
      // The title it was first saved with: renaming the routine does not rewrite the past.
      sessionTitle: stored?.sessionTitle ?? (routine as NonNullable<typeof routine>).name,
      exercises: mergeOwnerExercises(input.exercises, { routine: routine?.exercises ?? [], names, measures, stored: stored?.exercises ?? [], stampAt }),
    };
    const exerciseIds = doneExerciseIds(content.exercises).map((id) => new Types.ObjectId(id));

    if (existing) {
      const data = codec.encrypt(existing._id.toString(), content);
      return toDto(userId, await writeIfUnchanged(userId, existing._id, input.version, { data, exerciseIds }));
    }
    // The id must exist before encrypting: the AAD binds the ciphertext to it.
    const _id = new Types.ObjectId();
    try {
      await OwnerWorkoutLog.create({ _id, userId, routineId, date, version: 1, exerciseIds, data: codec.encrypt(_id.toString(), content) });
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(CHANGED_MESSAGE, 409);
      throw error;
    }
    return toDto(userId, (await findByRoutineDay(userId, routineId, date)) as StoredLog);
  };

  // Newest first, up to 92 days.
  const list = async (userId: string, { from, to }: RangeInput): Promise<OwnerWorkoutLogDto[]> => {
    const last = to ?? today();
    parseDay(last);
    const first = from ?? addCalendarDays(last, 1 - WORKOUT_OWNER_DEFAULT_DAYS);
    parseDay(first);
    if (first > last || addCalendarDays(first, WORKOUT_OWNER_MAX_DAYS - 1) < last) throw new AppError(BAD_RANGE_MESSAGE, 400);
    const docs = await OwnerWorkoutLog.find({ userId, date: { $gte: parseDay(first), $lte: parseDay(last) } })
      .sort({ date: -1, createdAt: -1 })
      .select('+data')
      .lean<StoredLog[]>();
    return buildDtos(userId, docs);
  };

  const get = async (userId: string, logId: string): Promise<OwnerWorkoutLogDto> => {
    const doc = Types.ObjectId.isValid(logId)
      ? await OwnerWorkoutLog.findOne({ _id: logId, userId }).select('+data').lean<StoredLog>()
      : null;
    if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return toDto(userId, doc);
  };

  return { getByRoutineDay, save, list, get };
};

type OwnerWorkoutLogService = ReturnType<typeof createOwnerWorkoutLogService>;

export { createOwnerWorkoutLogService };
export type { OwnerSaveInput, OwnerWorkoutLogService, RangeInput };
