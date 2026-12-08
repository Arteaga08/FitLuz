import type { AppointmentStatus, ChargeDto, ChargeList, PatientBalanceDto, PaymentStatus } from '@app/shared';
import { Types } from 'mongoose';
import { APP_TIMEZONE } from '../config/tracking';
import { CalendarEvent } from '../models/CalendarEvent';
import { Patient } from '../models/Patient';
import { AppError } from '../utils/AppError';
import { parseCalendarDay } from '../utils/calendarDay';
import { buildMeta, parseListQuery } from '../utils/listQuery';
import { addCalendarDays, zonedDayStartUtc } from '../utils/zonedTime';
import { assertPatientExists } from './measurementLookups';

const BAD_STATUS_MESSAGE = 'Revisa el filtro de estado del cobro.';
const BAD_DAY_MESSAGE = 'Revisa las fechas del filtro.';

// What counts as money owed: an attended appointment, not yet paid, with a fee above 0.
const PENDING = { kind: 'appointment', status: 'attended', paymentStatus: 'pending', feeCents: { $gt: 0 } } as const;

type PendingTotals = { pendingCents: number; pendingCount: number };

const sumPending = async (filter: Record<string, unknown>): Promise<PendingTotals> => {
  const [row] = await CalendarEvent.aggregate<{ cents: number; count: number }>([
    { $match: { ...PENDING, ...filter } },
    { $group: { _id: null, cents: { $sum: '$feeCents' }, count: { $sum: 1 } } },
  ]);
  return { pendingCents: row?.cents ?? 0, pendingCount: row?.count ?? 0 };
};

// Day filters are calendar days of the app time zone, both included.
const dayRange = (from: string | undefined, to: string | undefined): Record<string, Date> => {
  if ((from !== undefined && !parseCalendarDay(from)) || (to !== undefined && !parseCalendarDay(to))) {
    throw new AppError(BAD_DAY_MESSAGE, 400);
  }
  return {
    ...(from !== undefined ? { $gte: zonedDayStartUtc(from, APP_TIMEZONE) as Date } : {}),
    ...(to !== undefined ? { $lt: zonedDayStartUtc(addCalendarDays(to, 1), APP_TIMEZONE) as Date } : {}),
  };
};

// Charges are read from the plain columns only: nothing is decrypted, so titles and notes never leave the database.
const createChargeService = () => {
  const list = async (query: Record<string, unknown>): Promise<ChargeList> => {
    const { page, limit, skip, filters } = parseListQuery(query, {
      allowedSort: ['startAt'],
      allowedFilters: ['status', 'patientId', 'from', 'to'],
      defaultSort: '-startAt',
    });
    const { status, patientId, from, to } = filters;
    if (status !== undefined && status !== 'pending' && status !== 'paid') throw new AppError(BAD_STATUS_MESSAGE, 400);
    const range = dayRange(from, to);
    const empty: ChargeList = { items: [], meta: buildMeta(0, page, limit), pendingCents: 0 };
    if (patientId !== undefined && !Types.ObjectId.isValid(patientId)) return empty;

    // Only patients that still exist: leftovers of a failed deletion cascade cannot be opened or paid.
    const patientIds = await Patient.distinct('_id', patientId !== undefined ? { _id: patientId } : {});
    const scope: Record<string, unknown> = {
      patientId: { $in: patientIds },
      ...(from !== undefined || to !== undefined ? { startAt: range } : {}),
    };
    // Owed money (attended, unpaid) and collected money (paid, in any status, advance payments included).
    const owed = { status: 'attended', paymentStatus: 'pending' };
    const collected = { paymentStatus: 'paid' };
    const statusFilter: Record<string, unknown> =
      status === 'pending' ? owed : status === 'paid' ? collected : { $or: [{ status: 'attended' }, { paymentStatus: 'paid' }] };
    const filter: Record<string, unknown> = { kind: 'appointment', feeCents: { $gt: 0 }, ...statusFilter, ...scope };

    const [docs, total, totals] = await Promise.all([
      CalendarEvent.find(filter).select('-content').sort({ startAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
      CalendarEvent.countDocuments(filter),
      status === 'paid' ? { pendingCents: 0, pendingCount: 0 } : sumPending(scope),
    ]);
    const patients = await Patient.find({ _id: { $in: [...new Set(docs.map((doc) => String(doc.patientId)))] } })
      .select('firstName lastName')
      .lean();
    const names = new Map(patients.map((patient) => [String(patient._id), `${patient.firstName} ${patient.lastName}`]));
    const items: ChargeDto[] = docs.map((doc) => ({
      eventId: String(doc._id),
      patientId: String(doc.patientId),
      patientName: names.get(String(doc.patientId)) ?? '',
      startAt: doc.startAt.toISOString(),
      status: doc.status as AppointmentStatus,
      feeCents: doc.feeCents ?? 0,
      paymentStatus: (doc.paymentStatus ?? 'pending') as PaymentStatus,
      paidAt: doc.paidAt ? doc.paidAt.toISOString() : null,
    }));
    return { items, meta: buildMeta(total, page, limit), pendingCents: totals.pendingCents };
  };

  const balanceForPatient = async (patientId: string): Promise<PatientBalanceDto> => {
    await assertPatientExists(patientId);
    return sumPending({ patientId: new Types.ObjectId(patientId) });
  };

  return { list, balanceForPatient };
};

type ChargeService = ReturnType<typeof createChargeService>;

export { createChargeService };
export type { ChargeService };
