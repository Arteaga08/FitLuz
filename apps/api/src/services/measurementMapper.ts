import type { MeasurementDto, MeasurementValues } from '@app/shared';
import { formatCalendarDay } from '../utils/calendarDay';

// Structural type shared by hydrated and lean documents.
type MeasurementLike = {
  _id: { toString: () => string };
  patientId: { toString: () => string };
  date: Date;
  createdAt: Date;
  updatedAt: Date;
};

const toMeasurementDto = (doc: MeasurementLike, values: MeasurementValues): MeasurementDto => ({
  ...values,
  id: doc._id.toString(),
  patientId: doc.patientId.toString(),
  date: formatCalendarDay(doc.date),
  createdAt: doc.createdAt.toISOString(),
  updatedAt: doc.updatedAt.toISOString(),
});

export { toMeasurementDto };
export type { MeasurementLike };
