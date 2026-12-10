import type { PatientDetail, PatientSex } from '@app/shared';
import { messages } from '@/lib/messages/es-MX';

// The same rules as the API, so each problem shows next to its field. The API still has the last word.
const CLINICAL_LIMITS = { injuries: 800, allergies: 800, conditions: 800, notes: 2000 } as const;
const GOAL_LIMIT = 300;
const NAME_LIMIT = 80;
const EMAIL_LIMIT = 254;
const MAX_TAGS = 20;
const MIN_BIRTH_DATE = '1900-01-01';
const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;
const EMAIL_PATTERN = /^[^\s@]+@(?:[^\s@.]+\.)+[^\s@.]{2,}$/;
// A "<" that opens a tag. "<70" or "5 < 7" are fine.
const MARKUP_PATTERN = /<\s*[a-z!/?]/i;
const DEFAULT_PHONE = '+52 ';

type ClinicalField = keyof typeof CLINICAL_LIMITS;

type PatientFormValues = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  birthDate: string;
  sex: PatientSex | '';
  heightCm: string;
  goal: string;
  tagIds: string[];
} & Record<ClinicalField, string>;

type PatientFormErrors = Partial<Record<keyof PatientFormValues, string>>;

type PatientInput = Omit<PatientFormValues, 'sex' | 'heightCm'> & { sex: PatientSex; heightCm: number };

const emptyPatientForm = (): PatientFormValues => ({
  firstName: '',
  lastName: '',
  phone: DEFAULT_PHONE,
  email: '',
  birthDate: '',
  sex: '',
  heightCm: '',
  goal: '',
  tagIds: [],
  injuries: '',
  allergies: '',
  conditions: '',
  notes: '',
});

const toFormValues = (patient: PatientDetail): PatientFormValues => ({
  firstName: patient.firstName,
  lastName: patient.lastName,
  phone: patient.phone,
  email: patient.email ?? '',
  birthDate: patient.birthDate,
  sex: patient.sex,
  heightCm: String(patient.heightCm),
  goal: patient.goal,
  tagIds: patient.tagIds,
  injuries: patient.injuries,
  allergies: patient.allergies,
  conditions: patient.conditions,
  notes: patient.notes,
});

const cleanPhone = (phone: string) => phone.replace(/[\s\-()]/g, '');
const height = (value: string) => Number(value.trim().replace(',', '.'));

const freeText = (value: string, max: number): string | undefined => {
  const { errors } = messages.patientForm;
  if (value.trim().length > max) return errors.tooLong(max);
  return MARKUP_PATTERN.test(value) ? errors.markup : undefined;
};

const validatePatientForm = (values: PatientFormValues, today: string): PatientFormErrors => {
  const { errors } = messages.patientForm;
  const found: PatientFormErrors = {};
  const add = (field: keyof PatientFormValues, message: string | undefined) => {
    if (message) found[field] = message;
  };

  for (const field of ['firstName', 'lastName'] as const) {
    const name = values[field].trim();
    add(
      field,
      !name
        ? errors[field]
        : name.length > NAME_LIMIT
          ? errors.nameTooLong
          : MARKUP_PATTERN.test(name)
            ? errors.markup
            : undefined,
    );
  }
  add('phone', PHONE_PATTERN.test(cleanPhone(values.phone)) ? undefined : errors.phone);

  const email = values.email.trim();
  add('email', email && (!EMAIL_PATTERN.test(email) || email.length > EMAIL_LIMIT) ? errors.email : undefined);

  const { birthDate } = values;
  add(
    'birthDate',
    !birthDate ? errors.birthDate : birthDate < MIN_BIRTH_DATE || birthDate > today ? errors.birthDateRange : undefined,
  );
  add('sex', values.sex ? undefined : errors.sex);

  const cm = height(values.heightCm);
  add(
    'heightCm',
    !values.heightCm.trim() || Number.isNaN(cm) ? errors.height : cm < 50 || cm > 250 ? errors.heightRange : undefined,
  );

  add('goal', freeText(values.goal, GOAL_LIMIT));
  for (const field of Object.keys(CLINICAL_LIMITS) as ClinicalField[]) {
    add(field, freeText(values[field], CLINICAL_LIMITS[field]));
  }
  return found;
};

/** Call only with values that passed `validatePatientForm`. */
const toPatientInput = (values: PatientFormValues): PatientInput => ({
  firstName: values.firstName.trim(),
  lastName: values.lastName.trim(),
  phone: cleanPhone(values.phone),
  email: values.email.trim(),
  birthDate: values.birthDate,
  sex: values.sex as PatientSex,
  heightCm: height(values.heightCm),
  goal: values.goal.trim(),
  tagIds: values.tagIds,
  injuries: values.injuries.trim(),
  allergies: values.allergies.trim(),
  conditions: values.conditions.trim(),
  notes: values.notes.trim(),
});

export {
  CLINICAL_LIMITS,
  emptyPatientForm,
  GOAL_LIMIT,
  MAX_TAGS,
  MIN_BIRTH_DATE,
  toFormValues,
  toPatientInput,
  validatePatientForm,
};
export type { ClinicalField, PatientFormErrors, PatientFormValues, PatientInput };
