import type { Logger } from '../config/logger';
import { AuditLog } from '../models/AuditLog';
import { CalendarEvent } from '../models/CalendarEvent';
import { CalendarLabel } from '../models/CalendarLabel';
import { Consent } from '../models/Consent';
import { ConsentToken } from '../models/ConsentToken';
import { DietTemplate } from '../models/DietTemplate';
import { DigestRun } from '../models/DigestRun';
import { Exercise } from '../models/Exercise';
import { ExerciseCategory } from '../models/ExerciseCategory';
import { ExerciseEquipment } from '../models/ExerciseEquipment';
import { Food } from '../models/Food';
import { Measurement } from '../models/Measurement';
import { MetricDefinition } from '../models/MetricDefinition';
import { Patient } from '../models/Patient';
import { OwnerRoutine } from '../models/OwnerRoutine';
import { OwnerWorkoutLog } from '../models/OwnerWorkoutLog';
import { PatientAccess } from '../models/PatientAccess';
import { Plan } from '../models/Plan';
import { PortalSession } from '../models/PortalSession';
import { PrivacyNotice } from '../models/PrivacyNotice';
import { RefreshToken } from '../models/RefreshToken';
import { RoutineTemplate } from '../models/RoutineTemplate';
import { Settings } from '../models/Settings';
import { Tag } from '../models/Tag';
import { TelegramLink } from '../models/TelegramLink';
import { TelegramLinkToken } from '../models/TelegramLinkToken';
import { User } from '../models/User';
import { WorkoutLog } from '../models/WorkoutLog';
import { WorkoutVideo } from '../models/WorkoutVideo';
import { WorkoutVideoUpload } from '../models/WorkoutVideoUpload';

const INDEXED_MODELS = [
  AuditLog,
  CalendarEvent,
  CalendarLabel,
  Consent,
  ConsentToken,
  DietTemplate,
  DigestRun,
  Exercise,
  ExerciseCategory,
  ExerciseEquipment,
  Food,
  Measurement,
  MetricDefinition,
  OwnerRoutine,
  OwnerWorkoutLog,
  Patient,
  PatientAccess,
  Plan,
  PortalSession,
  PrivacyNotice,
  RefreshToken,
  RoutineTemplate,
  Settings,
  Tag,
  TelegramLink,
  TelegramLinkToken,
  User,
  WorkoutLog,
  WorkoutVideo,
  WorkoutVideoUpload,
];

// Production connects with autoIndex off, and several guarantees are unique indexes (one active plan per patient,
// one measurement per day, single-use links). createIndexes ignores autoIndex and is a no-op when they exist.
const ensureIndexes = async (logger: Pick<Logger, 'error'>): Promise<void> => {
  await Promise.all(
    INDEXED_MODELS.map((model) =>
      model.createIndexes().catch((error: { code?: number }) => {
        // Name and code only: a duplicate key message carries the document values.
        logger.error({ model: model.modelName, code: error.code }, 'Index creation failed');
        throw error;
      }),
    ),
  );
};

export { INDEXED_MODELS, ensureIndexes };
