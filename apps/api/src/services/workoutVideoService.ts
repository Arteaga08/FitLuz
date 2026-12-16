import type { WorkoutVideoDto } from '@app/shared';
import { Types } from 'mongoose';
import type { Logger } from '../config/logger';
import { APP_TIMEZONE } from '../config/tracking';
import { WORKOUT_EDITABLE_DAYS } from '../config/workoutLog';
import {
  WORKOUT_VIDEO_DAILY_LIMIT,
  WORKOUT_VIDEO_HEADER_BYTES,
  WORKOUT_VIDEO_RETENTION_DAYS,
} from '../config/workoutVideo';
import type { VideoStorage } from '../integrations/videoStorage/videoStoragePort';
import { createVideoKey } from '../integrations/videoStorage/videoStoragePort';
import { WorkoutLog } from '../models/WorkoutLog';
import { WorkoutVideo } from '../models/WorkoutVideo';
import { WorkoutVideoUpload } from '../models/WorkoutVideoUpload';
import { AppError } from '../utils/AppError';
import { formatCalendarDay, todayInZone } from '../utils/calendarDay';
import { addCalendarDays } from '../utils/zonedTime';
import type { AuditService } from './auditService';
import type { WorkoutLogCodec } from './workoutLogCodec';
import { isPastDue, toVideoDto } from './workoutVideoReader';

type WorkoutVideoServiceDeps = {
  storage: VideoStorage;
  codec: Pick<WorkoutLogCodec, 'decrypt'>;
  audit: Pick<AuditService, 'record'>;
  logger: Pick<Logger, 'warn'>;
  now?: () => Date;
};

type UploadInput = { entryId: string; contentType: 'video/mp4' | 'video/webm'; sizeBytes: number };
type UploadRequest = { videoId: string; uploadUrl: string; expiresAt: string };
type SignedVideoUrl = { url: string; expiresAt: string };
// Who did it: only ids and the IP, never the key nor a url.
type PatientActor = { patientId: string; ip?: string | undefined };
type OwnerActor = { actorId: string; ip?: string | undefined };
type AuditActor = { actorType: 'patient' | 'user'; actorId: string; ip?: string | undefined };
type StoredLog = { _id: Types.ObjectId; date: Date; data: string };
type StoredVideo = {
  _id: Types.ObjectId;
  patientId: Types.ObjectId;
  logId: Types.ObjectId;
  entryId: string;
  key: string;
  status: WorkoutVideoDto['status'];
  contentType: string;
  sizeBytes: number;
  readyAt?: Date | null;
  expiresAt?: Date | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const NOT_FOUND_MESSAGE = 'No encontramos ese video.';
const LOG_NOT_FOUND_MESSAGE = 'No encontramos ese registro.';
const GONE_MESSAGE = 'El video ya no está disponible.';
const NOT_EDITABLE_MESSAGE = 'Solo puedes agregar o cambiar videos de los últimos 7 días.';
const UNKNOWN_ENTRY_MESSAGE = 'Ese ejercicio no está en tu registro.';
const DAILY_LIMIT_MESSAGE = 'Llegaste al máximo de videos por hoy. Intenta mañana.';
const NOT_RECEIVED_MESSAGE = 'No recibimos tu video. Intenta subirlo de nuevo.';
const BAD_UPLOAD_MESSAGE = 'El video no se subió bien. Grábalo e intenta de nuevo.';

const hasMp4Signature = (header: Buffer): boolean => header.subarray(4, 8).toString('latin1') === 'ftyp';
const hasWebmSignature = (header: Buffer): boolean => header.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
const SIGNATURES: Record<string, (header: Buffer) => boolean> = { 'video/mp4': hasMp4Signature, 'video/webm': hasWebmSignature };

// The type as the bucket reports it, without parameters ("video/webm;codecs=vp8" is video/webm).
const baseType = (contentType: string): string => (contentType.split(';')[0] ?? '').trim().toLowerCase();

// Videos of the workout log. The patient id is in every filter: a video of someone else does not exist here, and a key
// is only signed after the owner of its video was checked.
const createWorkoutVideoService = ({ storage, codec, audit, logger, now = () => new Date() }: WorkoutVideoServiceDeps) => {
  const today = (): string => todayInZone(now(), APP_TIMEZONE);
  const isEditableDay = (date: Date): boolean => {
    const day = formatCalendarDay(date);
    return day >= addCalendarDays(today(), 1 - WORKOUT_EDITABLE_DAYS) && day <= today();
  };

  const findLog = async (patientId: string, logId: Types.ObjectId | string): Promise<StoredLog | null> =>
    WorkoutLog.findOne({ _id: logId, patientId }).select('date +data').lean<StoredLog>();

  const hasEntry = (log: StoredLog, entryId: string): boolean =>
    codec.decrypt(log._id.toString(), log.data).exercises.some((exercise) => exercise.id === entryId);

  const findVideo = async (patientId: string, videoId: string): Promise<StoredVideo | null> =>
    Types.ObjectId.isValid(videoId) ? WorkoutVideo.findOne({ _id: videoId, patientId }).lean<StoredVideo>() : null;

  const requireVideo = async (patientId: string, videoId: string): Promise<StoredVideo> => {
    const video = await findVideo(patientId, videoId);
    if (!video) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return video;
  };

  // Only the video id: never the key, a url or what the exercise is called.
  const record = (actor: AuditActor, action: string, videoId: string) =>
    audit.record({ ...actor, action, module: 'workouts', targetId: videoId });

  // Every request counts, uploaded or not: it is what costs money and what a runaway client would repeat. It is
  // written before counting, so requests that arrive together cannot all pass.
  const takeUploadSlot = async (patientId: string): Promise<Types.ObjectId> => {
    const at = now();
    const slot = await WorkoutVideoUpload.create({ patientId, createdAt: at });
    const recent = await WorkoutVideoUpload.countDocuments({ patientId, createdAt: { $gte: new Date(at.getTime() - DAY_MS) } });
    if (recent <= WORKOUT_VIDEO_DAILY_LIMIT) return slot._id;
    await WorkoutVideoUpload.deleteOne({ _id: slot._id });
    throw new AppError(DAILY_LIMIT_MESSAGE, 429);
  };

  // Step 1: the patient says what she is about to upload. Nothing is stored yet except the pending record.
  const requestUpload = async (actor: PatientActor, logId: string, input: UploadInput): Promise<UploadRequest> => {
    const log = await findLog(actor.patientId, logId);
    if (!log) throw new AppError(LOG_NOT_FOUND_MESSAGE, 404);
    if (!isEditableDay(log.date)) throw new AppError(NOT_EDITABLE_MESSAGE, 400);
    if (!hasEntry(log, input.entryId)) throw new AppError(UNKNOWN_ENTRY_MESSAGE, 400);
    const slot = await takeUploadSlot(actor.patientId);

    const key = createVideoKey();
    const video = await WorkoutVideo.create({
      patientId: actor.patientId,
      logId: log._id,
      entryId: input.entryId,
      key,
      contentType: input.contentType,
      sizeBytes: input.sizeBytes,
    });
    try {
      const signed = await storage.signUpload({ key, contentType: input.contentType, sizeBytes: input.sizeBytes });
      return { videoId: video.id, uploadUrl: signed.url, expiresAt: signed.expiresAt.toISOString() };
    } catch (error) {
      await WorkoutVideo.deleteOne({ _id: video._id });
      // Nothing was signed: our failure does not spend one of her requests.
      await WorkoutVideoUpload.deleteOne({ _id: slot });
      throw error;
    }
  };

  // What did not pass the checks leaves nothing behind: not the object, not the pending record.
  const discard = async (video: StoredVideo): Promise<void> => {
    await storage.remove(video.key);
    await WorkoutVideo.deleteOne({ _id: video._id, status: 'pending' });
  };

  const reject = async (video: StoredVideo, message: string, statusCode = 400): Promise<never> => {
    await discard(video);
    throw new AppError(message, statusCode);
  };

  // The browser said what it uploaded; the bucket says what it got. Size, type and the first bytes must agree.
  const inspectUpload = async (video: StoredVideo): Promise<'missing' | 'bad' | 'ok'> => {
    const stored = await storage.head(video.key);
    if (!stored) return 'missing';
    if (stored.sizeBytes !== video.sizeBytes || baseType(stored.contentType) !== video.contentType) return 'bad';
    const header = await storage.readRange(video.key, 0, WORKOUT_VIDEO_HEADER_BYTES - 1);
    const looksRight = header !== null && header.length >= WORKOUT_VIDEO_HEADER_BYTES && (SIGNATURES[video.contentType]?.(header) ?? false);
    return looksRight ? 'ok' : 'bad';
  };

  // A new video of an exercise replaces the previous one: object deleted, record kept as expired. The newest wins, so
  // two confirms at the same time still leave exactly one. A failing bucket does not undo the confirm: the lifecycle
  // rule of the bucket finishes the job.
  const replacePrevious = async (video: StoredVideo): Promise<void> => {
    const ready = await WorkoutVideo.find({ patientId: video.patientId, logId: video.logId, entryId: video.entryId, status: 'ready' })
      .sort({ readyAt: -1, _id: -1 })
      .lean<StoredVideo[]>();
    for (const old of ready.slice(1)) {
      const expired = await WorkoutVideo.updateOne({ _id: old._id, status: 'ready' }, { $set: { status: 'expired' } });
      if (expired.modifiedCount === 0) continue;
      try {
        await storage.remove(old.key);
      } catch {
        logger.warn({ operation: 'replace' }, 'Could not delete a replaced video; the bucket lifecycle rule will');
      }
    }
  };

  // Step 3: the patient says the PUT is done. Nothing is trusted until the bucket agrees.
  const confirm = async (actor: PatientActor, videoId: string): Promise<WorkoutVideoDto> => {
    const video = await requireVideo(actor.patientId, videoId);
    if (video.status === 'expired') throw new AppError(GONE_MESSAGE, 404);
    if (video.status === 'ready') return toVideoDto(video, now());

    const log = await findLog(actor.patientId, video.logId);
    if (!log) return reject(video, LOG_NOT_FOUND_MESSAGE, 404);
    if (!isEditableDay(log.date)) return reject(video, NOT_EDITABLE_MESSAGE);
    if (!hasEntry(log, video.entryId)) return reject(video, UNKNOWN_ENTRY_MESSAGE);
    const inspection = await inspectUpload(video);
    if (inspection === 'missing') return reject(video, NOT_RECEIVED_MESSAGE);
    if (inspection === 'bad') return reject(video, BAD_UPLOAD_MESSAGE);

    const readyAt = now();
    const expiresAt = new Date(readyAt.getTime() + WORKOUT_VIDEO_RETENTION_DAYS * DAY_MS);
    const confirmed = await WorkoutVideo.findOneAndUpdate(
      { _id: video._id, patientId: actor.patientId, status: 'pending' },
      { $set: { status: 'ready', readyAt, expiresAt } },
      { returnDocument: 'after' },
    ).lean<StoredVideo>();
    if (!confirmed) {
      // Someone else confirmed or deleted it while this one was checking.
      const current = await requireVideo(actor.patientId, videoId);
      if (current.status !== 'ready') throw new AppError(NOT_FOUND_MESSAGE, 404);
      return toVideoDto(current, now());
    }
    await replacePrevious(confirmed);
    await record({ actorType: 'patient', actorId: actor.patientId, ip: actor.ip }, 'workout_video.uploaded', videoId);
    return toVideoDto(confirmed, now());
  };

  // Only a ready video that has not reached its day can be played.
  const readableVideo = async (patientId: string, videoId: string): Promise<StoredVideo> => {
    const video = await requireVideo(patientId, videoId);
    if (video.status === 'pending') throw new AppError(NOT_FOUND_MESSAGE, 404);
    if (video.status === 'expired' || isPastDue(video, now())) throw new AppError(GONE_MESSAGE, 404);
    return video;
  };

  // The url is never stored nor logged: it goes to the caller and nowhere else.
  const signedUrl = async (video: StoredVideo): Promise<SignedVideoUrl> => {
    const signed = await storage.signRead({ key: video.key });
    return { url: signed.url, expiresAt: signed.expiresAt.toISOString() };
  };

  const readUrlForPatient = async (actor: PatientActor, videoId: string): Promise<SignedVideoUrl> => {
    const result = await signedUrl(await readableVideo(actor.patientId, videoId));
    await record({ actorType: 'patient', actorId: actor.patientId, ip: actor.ip }, 'workout_video.viewed', videoId);
    return result;
  };

  // Her side: the video must belong to the patient of the url, or it does not exist.
  const readUrlForOwner = async (actor: OwnerActor, patientId: string, videoId: string): Promise<SignedVideoUrl> => {
    const result = await signedUrl(await readableVideo(patientId, videoId));
    await record({ actorType: 'user', actorId: actor.actorId, ip: actor.ip }, 'workout_video.viewed', videoId);
    return result;
  };

  // The patient deletes her own video inside the editing window; the record stays, expired.
  const remove = async (actor: PatientActor, videoId: string): Promise<void> => {
    const video = await requireVideo(actor.patientId, videoId);
    if (video.status === 'expired') return;
    if (video.status === 'pending') {
      await discard(video);
      return;
    }
    const log = await findLog(actor.patientId, video.logId);
    if (!log) throw new AppError(LOG_NOT_FOUND_MESSAGE, 404);
    if (!isEditableDay(log.date)) throw new AppError(NOT_EDITABLE_MESSAGE, 400);
    // The object goes first: if the bucket fails the video stays ready and she can try again.
    await storage.remove(video.key);
    await WorkoutVideo.updateOne({ _id: video._id, status: 'ready' }, { $set: { status: 'expired' } });
    await record({ actorType: 'patient', actorId: actor.patientId, ip: actor.ip }, 'workout_video.deleted', videoId);
  };

  return { requestUpload, confirm, readUrlForPatient, readUrlForOwner, remove };
};

type WorkoutVideoService = ReturnType<typeof createWorkoutVideoService>;

export { createWorkoutVideoService };
export type { OwnerActor, PatientActor, SignedVideoUrl, UploadInput, UploadRequest, WorkoutVideoService };
