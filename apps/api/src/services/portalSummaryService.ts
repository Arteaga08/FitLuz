import type { PortalSummaryDto } from '@app/shared';
import { Patient } from '../models/Patient';
import { AppError } from '../utils/AppError';
import type { MeasurementService } from './measurementService';
import { findPortalAppointments } from './portalAppointments';
import { buildMetricSummary } from './portalMetricSummary';
import type { WorkoutLogService } from './workoutLogService';

type PortalSummaryDeps = {
  measurements: Pick<MeasurementService, 'history'>;
  workouts: Pick<WorkoutLogService, 'trainingStatsForPatient'>;
  now?: () => Date;
};

const NOT_FOUND_MESSAGE = 'No encontramos tu información.';

// "Mi resumen": the patient's own data, read only. Nothing clinical, nothing about money, nothing of the owner's.
const createPortalSummaryService = ({ measurements, workouts, now = () => new Date() }: PortalSummaryDeps) => {
  const getSummary = async (patientId: string): Promise<PortalSummaryDto> => {
    const [patient, appointments, records, training] = await Promise.all([
      Patient.findById(patientId).select('firstName goal').lean(),
      findPortalAppointments(patientId, now()),
      measurements.history(patientId, {}),
      workouts.trainingStatsForPatient(patientId),
    ]);
    if (!patient) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return {
      firstName: patient.firstName,
      goal: patient.goal,
      ...appointments,
      measurements: buildMetricSummary(records),
      training,
    };
  };

  return { getSummary };
};

type PortalSummaryService = ReturnType<typeof createPortalSummaryService>;

export { createPortalSummaryService };
export type { PortalSummaryService };
