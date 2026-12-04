import type { MeasurementValues } from '@app/shared';
import type { Logger } from '../config/logger';
import { INPUT_METRICS } from '../config/tracking';
import { AppError } from '../utils/AppError';
import type { FieldCipher } from '../utils/fieldCipher';

type MeasurementCodecDeps = { cipher: FieldCipher; logger: Pick<Logger, 'error'> };

const DECRYPT_FAILED_MESSAGE =
  'No pudimos abrir este registro. Intenta de nuevo y, si sigue igual, avisa a soporte.';

const OPTIONAL_KEYS = INPUT_METRICS.map((metric) => metric.key).filter((key) => key !== 'weightKg');

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// Defends against a payload that decrypts fine but has the wrong shape (bad data, or a future bug).
const isMeasurementValues = (value: unknown): value is MeasurementValues => {
  if (!isRecord(value)) return false;
  if (!isFiniteNumber(value.weightKg) || !isFiniteNumber(value.bmi) || !isFiniteNumber(value.heightCmSnapshot)) return false;
  if (OPTIONAL_KEYS.some((key) => value[key] !== undefined && !isFiniteNumber(value[key]))) return false;
  if (typeof value.notes !== 'string' || !Array.isArray(value.custom)) return false;
  return value.custom.every(
    (entry) => isRecord(entry) && typeof entry.definitionId === 'string' && isFiniteNumber(entry.value),
  );
};

// Binds the ciphertext to its measurement, so it cannot be copied to another record.
const dataAad = (measurementId: string): string => `measurement:${measurementId}:data`;

const createMeasurementCodec = ({ cipher, logger }: MeasurementCodecDeps) => {
  const encrypt = (measurementId: string, values: MeasurementValues): string =>
    cipher.encrypt(JSON.stringify(values), dataAad(measurementId));

  const decrypt = (measurementId: string, payload: string): MeasurementValues => {
    try {
      const parsed: unknown = JSON.parse(cipher.decrypt(payload, dataAad(measurementId)));
      if (isMeasurementValues(parsed)) return parsed;
    } catch {
      // Falls through to the generic failure below.
    }
    // Only the id: the error message and the payload could leak clinical data.
    logger.error({ measurementId }, 'Measurement could not be decrypted');
    throw new AppError(DECRYPT_FAILED_MESSAGE, 500, false);
  };

  return { encrypt, decrypt };
};

type MeasurementCodec = ReturnType<typeof createMeasurementCodec>;

export { createMeasurementCodec };
export type { MeasurementCodec };
