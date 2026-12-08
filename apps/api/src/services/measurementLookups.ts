import { Types } from 'mongoose';
import { Measurement } from '../models/Measurement';
import { Patient } from '../models/Patient';
import { AppError } from '../utils/AppError';
import { parseCalendarDay } from '../utils/calendarDay';

const PATIENT_NOT_FOUND = 'No encontramos a ese paciente.';
const NOT_FOUND_MESSAGE = 'No encontramos ese registro.';
const BAD_DATE_MESSAGE = 'Revisa la fecha del registro.';

// Malformed ids are the same as missing ones: 404, never 400 or 403.
const findPatientHeight = async (patientId: string): Promise<number> => {
  const patient = Types.ObjectId.isValid(patientId) ? await Patient.findById(patientId).select('heightCm').lean() : null;
  if (!patient) throw new AppError(PATIENT_NOT_FOUND, 404);
  return patient.heightCm;
};

const patientExists = async (patientId: string): Promise<boolean> =>
  Types.ObjectId.isValid(patientId) && (await Patient.exists({ _id: patientId })) !== null;

const assertPatientExists = async (patientId: string): Promise<void> => {
  if (!(await patientExists(patientId))) {
    throw new AppError(PATIENT_NOT_FOUND, 404);
  }
};

// Every query filters by { _id, patientId }: another patient's record is a 404.
const findStoredMeasurement = async (patientId: string, measurementId: string) => {
  const valid = Types.ObjectId.isValid(patientId) && Types.ObjectId.isValid(measurementId);
  const doc = valid ? await Measurement.findOne({ _id: measurementId, patientId }) : null;
  if (!doc) throw new AppError(NOT_FOUND_MESSAGE, 404);
  return doc;
};

// A record left behind by a failed deletion cascade is as gone as its patient: it can only be erased.
const findOwnedMeasurement = async (patientId: string, measurementId: string) => {
  const doc = await findStoredMeasurement(patientId, measurementId);
  if (!(await patientExists(patientId))) throw new AppError(NOT_FOUND_MESSAGE, 404);
  return doc;
};

const parseDay = (input: string): Date => {
  const date = parseCalendarDay(input);
  if (!date) throw new AppError(BAD_DATE_MESSAGE, 400);
  return date;
};

export { assertPatientExists, findOwnedMeasurement, findPatientHeight, findStoredMeasurement, parseDay, patientExists };
