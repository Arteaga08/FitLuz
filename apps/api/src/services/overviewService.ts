import type { OverviewDto, PlanToRenewDto } from '@app/shared';
import type { Types } from 'mongoose';
import { OVERVIEW_CHARGES_LIMIT, PLANS_TO_RENEW_MAX, PLAN_RENEWAL_WINDOW_DAYS } from '../config/pdf';
import { APP_TIMEZONE } from '../config/tracking';
import { Patient } from '../models/Patient';
import { Plan } from '../models/Plan';
import { formatCalendarDay, parseCalendarDay, todayInZone } from '../utils/calendarDay';
import { addCalendarDays } from '../utils/zonedTime';
import type { CalendarEventService } from './calendarEventService';
import type { ChargeService } from './chargeService';

type OverviewServiceDeps = {
  events: Pick<CalendarEventService, 'listRange'>;
  charges: Pick<ChargeService, 'list'>;
  now?: () => Date;
};

type RenewalRow = {
  _id: Types.ObjectId;
  planId: Types.ObjectId;
  title: string;
  endDate: Date;
  patient: { firstName: string; lastName: string };
};

// For each active patient, only the plan that ends last counts: a newer one (even a draft) takes her off the list.
// The encrypted content is never read.
const findPlansToRenew = async (today: string): Promise<PlanToRenewDto[]> => {
  const limit = parseCalendarDay(addCalendarDays(today, PLAN_RENEWAL_WINDOW_DAYS)) as Date;
  const rows = await Plan.aggregate<RenewalRow>([
    { $project: { patientId: 1, title: 1, endDate: 1 } },
    { $sort: { patientId: 1, endDate: -1, _id: -1 } },
    { $group: { _id: '$patientId', planId: { $first: '$_id' }, title: { $first: '$title' }, endDate: { $first: '$endDate' } } },
    { $match: { endDate: { $lte: limit } } },
    { $lookup: { from: Patient.collection.name, localField: '_id', foreignField: '_id', as: 'patient' } },
    { $unwind: '$patient' },
    { $match: { 'patient.status': 'active' } },
    { $sort: { endDate: 1, _id: 1 } },
    { $limit: PLANS_TO_RENEW_MAX },
  ]);
  return rows.map((row) => {
    const endDate = formatCalendarDay(row.endDate);
    return {
      planId: String(row.planId),
      patientId: String(row._id),
      patientName: `${row.patient.firstName} ${row.patient.lastName}`,
      title: row.title,
      endDate,
      isExpired: endDate < today,
    };
  });
};

// Home: what needs attention today, in one request.
const createOverviewService = ({ events, charges, now = () => new Date() }: OverviewServiceDeps) => {
  const get = async (): Promise<OverviewDto> => {
    const date = todayInZone(now(), APP_TIMEZONE);
    const [todayEvents, pending, plansToRenew] = await Promise.all([
      events.listRange({ from: date, to: date }),
      charges.list({ status: 'pending', limit: String(OVERVIEW_CHARGES_LIMIT) }),
      findPlansToRenew(date),
    ]);
    return {
      date,
      appointments: todayEvents.filter((event) => event.kind === 'appointment'),
      tasks: todayEvents.filter((event) => event.kind === 'task'),
      pendingCharges: { items: pending.items, count: pending.meta.total, totalCents: pending.pendingCents },
      plansToRenew,
    };
  };

  return { get };
};

type OverviewService = ReturnType<typeof createOverviewService>;

export { createOverviewService };
export type { OverviewService };
