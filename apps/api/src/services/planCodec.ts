import type { PlanContent } from '@app/shared';
import { EXERCISE_MEASURES } from '../config/library';
import type { Logger } from '../config/logger';
import { SET_TYPES, WEEKDAYS } from '../config/plans';
import { AppError } from '../utils/AppError';
import type { FieldCipher } from '../utils/fieldCipher';

type PlanCodecDeps = { cipher: FieldCipher; logger: Pick<Logger, 'error'> };

const DECRYPT_FAILED_MESSAGE = 'No pudimos abrir este plan. Intenta de nuevo y, si sigue igual, avisa a soporte.';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const isWeekday = (value: unknown): boolean => isString(value) && (WEEKDAYS as readonly string[]).includes(value);
const everyRecord = (value: unknown, check: (entry: Record<string, unknown>) => boolean): boolean =>
  Array.isArray(value) && value.every((entry) => isRecord(entry) && check(entry));

const isSet = (entry: Record<string, unknown>): boolean =>
  (SET_TYPES as readonly unknown[]).includes(entry.type) &&
  isString(entry.reps) &&
  isString(entry.load) &&
  (entry.durationSeconds === undefined || entry.durationSeconds === null || typeof entry.durationSeconds === 'number');
const isExercise = (entry: Record<string, unknown>): boolean =>
  ['exerciseId', 'nameSnapshot', 'categoryNameSnapshot', 'equipmentNameSnapshot', 'notes'].every((key) => isString(entry[key])) &&
  (entry.measure === undefined || (EXERCISE_MEASURES as readonly unknown[]).includes(entry.measure)) &&
  everyRecord(entry.series, isSet) &&
  (entry.rest === null || typeof entry.rest === 'number');

const isSession = (entry: Record<string, unknown>): boolean => isString(entry.title) && everyRecord(entry.exercises, isExercise);
const isOverride = (entry: Record<string, unknown>): boolean =>
  typeof entry.weekNumber === 'number' &&
  isWeekday(entry.weekday) &&
  (entry.session === null || (isRecord(entry.session) && isSession(entry.session)));
const isMeal = (entry: Record<string, unknown>): boolean =>
  isString(entry.name) &&
  (entry.dish === undefined || isString(entry.dish)) &&
  isString(entry.notes) &&
  everyRecord(entry.items, (item) => isString(item.foodName) && isString(item.portion));

// Defends against a payload that decrypts fine but has the wrong shape (bad data, or a future bug).
const isPlanContent = (value: unknown): value is PlanContent => {
  if (!isRecord(value) || !isRecord(value.routine) || !isRecord(value.diet)) return false;
  const { routine, diet } = value;
  return (
    everyRecord(routine.baseWeek, (day) => isWeekday(day.weekday) && isSession(day)) &&
    everyRecord(routine.overrides, isOverride) &&
    everyRecord(diet.days, (day) => isWeekday(day.weekday) && everyRecord(day.meals, isMeal)) &&
    isString(diet.notes)
  );
};

// Binds the ciphertext to its plan, so it cannot be copied to another record.
const contentAad = (planId: string): string => `plan:${planId}:content`;

const createPlanCodec = ({ cipher, logger }: PlanCodecDeps) => {
  const encrypt = (planId: string, content: PlanContent): string => cipher.encrypt(JSON.stringify(content), contentAad(planId));

  const decrypt = (planId: string, payload: string): PlanContent => {
    try {
      const parsed: unknown = JSON.parse(cipher.decrypt(payload, contentAad(planId)));
      if (isPlanContent(parsed)) return parsed;
    } catch {
      // Falls through to the generic failure below.
    }
    // Only the id: the error message and the payload could leak clinical data.
    logger.error({ planId }, 'Plan could not be decrypted');
    throw new AppError(DECRYPT_FAILED_MESSAGE, 500, false);
  };

  return { encrypt, decrypt };
};

type PlanCodec = ReturnType<typeof createPlanCodec>;

export { contentAad, createPlanCodec };
export type { PlanCodec };
