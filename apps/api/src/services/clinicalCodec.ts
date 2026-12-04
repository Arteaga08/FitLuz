import type { ClinicalValues } from '@app/shared';
import type { Logger } from '../config/logger';
import { AppError } from '../utils/AppError';
import type { FieldCipher } from '../utils/fieldCipher';

const CLINICAL_FIELDS = ['injuries', 'allergies', 'conditions', 'notes'] as const;
type ClinicalField = (typeof CLINICAL_FIELDS)[number];

// undefined: not sent (leave as is) · null or blank: clear the field · text: encrypt it.
type ClinicalInput = Partial<Record<ClinicalField, string | null>>;
type ClinicalStored = Partial<Record<ClinicalField, string | null | undefined>>;
type EncryptedFields = { set: Partial<Record<ClinicalField, string>>; unset: ClinicalField[] };

type ClinicalCodecDeps = { cipher: FieldCipher; logger: Pick<Logger, 'error'> };

const DECRYPT_FAILED_MESSAGE =
  'No pudimos abrir el expediente. Intenta de nuevo y, si sigue igual, avisa a soporte.';

// Binds each ciphertext to its patient and field, so it cannot be copied to another record or column.
const fieldAad = (patientId: string, field: ClinicalField): string => `patient:${patientId}:${field}`;

const createClinicalCodec = ({ cipher, logger }: ClinicalCodecDeps) => {
  const encryptFields = (patientId: string, input: ClinicalInput): EncryptedFields => {
    const result: EncryptedFields = { set: {}, unset: [] };
    for (const field of CLINICAL_FIELDS) {
      const value = input[field];
      if (value === undefined) continue;
      const text = value === null ? '' : value.trim();
      if (text === '') result.unset.push(field);
      else result.set[field] = cipher.encrypt(text, fieldAad(patientId, field));
    }
    return result;
  };

  const decryptFields = (patientId: string, stored: ClinicalStored): ClinicalValues => {
    const values: ClinicalValues = { injuries: '', allergies: '', conditions: '', notes: '' };
    for (const field of CLINICAL_FIELDS) {
      const payload = stored[field];
      if (!payload) continue;
      try {
        values[field] = cipher.decrypt(payload, fieldAad(patientId, field));
      } catch {
        // Only ids and the field name: the error message and the payload could leak clinical data.
        logger.error({ patientId, field }, 'Clinical field could not be decrypted');
        throw new AppError(DECRYPT_FAILED_MESSAGE, 500, false);
      }
    }
    return values;
  };

  return { encryptFields, decryptFields };
};

type ClinicalCodec = ReturnType<typeof createClinicalCodec>;

export { CLINICAL_FIELDS, createClinicalCodec };
export type { ClinicalCodec, ClinicalField, ClinicalInput, ClinicalStored };
