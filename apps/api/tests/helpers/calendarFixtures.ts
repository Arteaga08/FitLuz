import { Types } from 'mongoose';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { CalendarLabel } from '../../src/models/CalendarLabel';
import { createAppointmentLifecycle } from '../../src/services/appointmentLifecycle';
import { createCalendarEventCodec } from '../../src/services/calendarEventCodec';
import { createCalendarEventService } from '../../src/services/calendarEventService';
import { createCalendarLabelService } from '../../src/services/calendarLabelService';
import { createChargeService } from '../../src/services/chargeService';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { createSilentLogger, createTestAudit } from './patientFixtures';

const CALENDAR_ENCRYPTION_KEY = 'fixture-key-0123456789-abcdefghij-0123456789-xyz';

// Client-side shapes: what POST /calendar-events accepts (instants always carry an explicit zone).
const buildAppointmentInput = (overrides: Record<string, unknown> = {}) => ({
  kind: 'appointment',
  patientId: new Types.ObjectId().toString(),
  labelId: new Types.ObjectId().toString(),
  startAt: '2026-12-10T10:00:00-06:00',
  endAt: '2026-12-10T11:00:00-06:00',
  title: 'Consulta de seguimiento',
  notes: '',
  ...overrides,
});

const buildTaskInput = (overrides: Record<string, unknown> = {}) => ({
  kind: 'task',
  labelId: new Types.ObjectId().toString(),
  title: 'Llamar al laboratorio',
  notes: '',
  date: '2026-12-10',
  ...overrides,
});

// The calendar services wired like the container does it: the real services, the test audit and a silent logger.
// `now` is injectable so status rules and paidAt can be tested without touching the clock.
// `defaultFeeCents` stands in for the fee read from Settings.
const createCalendarServicesForTest = ({ now, defaultFeeCents = 0 }: { now?: () => Date; defaultFeeCents?: number } = {}) => {
  const audit = createTestAudit();
  const logger = createSilentLogger();
  const codec = createCalendarEventCodec({ cipher: createFieldCipher(CALENDAR_ENCRYPTION_KEY, 'clinical'), logger });
  const getDefaultFeeCents = async (): Promise<number> => defaultFeeCents;
  // Fixed by default: the fixture dates must never turn into past days as the real calendar moves on.
  const clock = now ?? (() => new Date('2026-12-01T12:00:00Z'));
  const labelService = createCalendarLabelService({ audit });
  const calendarEventService = createCalendarEventService({ codec, audit, labels: labelService, getDefaultFeeCents, now: clock });
  const appointmentLifecycle = createAppointmentLifecycle({ events: calendarEventService, now: clock });
  const chargeService = createChargeService();
  return { audit, logger, codec, now: clock, getDefaultFeeCents, labelService, calendarEventService, appointmentLifecycle, chargeService };
};

let labelCounter = 0;

type TestLabelOverrides = { name?: string; color?: string; active?: boolean; seedKey?: string };

const createTestLabel = async (overrides: TestLabelOverrides = {}) => {
  labelCounter += 1;
  return CalendarLabel.create({ name: `Etiqueta ${labelCounter}`, color: '#2563EB', ...overrides });
};

type TestAppointmentOverrides = {
  labelId?: string;
  startAt?: string;
  endAt?: string;
  title?: string;
  notes?: string;
  status?: 'pending_confirmation' | 'confirmed' | 'attended' | 'cancelled' | 'no_show';
  feeCents?: number;
  paymentStatus?: 'paid' | 'pending';
  paidAt?: Date | null;
};

// An appointment straight from the model with its content encrypted by the same codec the services use.
const createTestAppointment = async (patientId: string, overrides: TestAppointmentOverrides = {}) => {
  const codec = createCalendarEventCodec({ cipher: createFieldCipher(CALENDAR_ENCRYPTION_KEY, 'clinical'), logger: createSilentLogger() });
  const _id = new Types.ObjectId();
  const { title = 'Consulta de prueba', notes = '', startAt = '2026-12-10T16:00:00.000Z', endAt, ...rest } = overrides;
  const start = new Date(startAt);
  return CalendarEvent.create({
    _id,
    kind: 'appointment',
    labelId: overrides.labelId ?? (await createTestLabel())._id,
    patientId,
    status: 'pending_confirmation',
    feeCents: 80000,
    paymentStatus: 'pending',
    ...rest,
    startAt: start,
    endAt: endAt ? new Date(endAt) : new Date(start.getTime() + 60 * 60 * 1000),
    content: codec.encrypt(_id.toString(), { title, notes }),
  });
};

export {
  CALENDAR_ENCRYPTION_KEY,
  buildAppointmentInput,
  buildTaskInput,
  createCalendarServicesForTest,
  createTestAppointment,
  createTestLabel,
};
