import { Schema, model } from 'mongoose';
import { APPOINTMENT_STATUSES, FEE_MAX_CENTS, PAYMENT_STATUSES, TASK_STATUSES } from '../config/calendar';

// Plain: what the agenda, the charges and the reminders (B7) filter on without decrypting.
// Encrypted: the title and the notes, in `content` (see calendarEventCodec).
const calendarEventSchema = new Schema(
  {
    kind: { type: String, enum: ['appointment', 'task'], required: true },
    labelId: { type: Schema.Types.ObjectId, ref: 'CalendarLabel', required: true },
    // Required for appointments (the service enforces it); optional for tasks.
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', default: null },
    content: { type: String, required: true, match: /^v1:/ },
    // UTC instants. An all-day task starts at midnight of its day in the app time zone and has no end.
    startAt: { type: Date, required: true },
    endAt: { type: Date, default: null },
    allDay: { type: Boolean, default: false },
    status: {
      type: String,
      required: true,
      validate: {
        validator(this: { kind?: string }, value: string) {
          const allowed: readonly string[] = this.kind === 'task' ? TASK_STATUSES : APPOINTMENT_STATUSES;
          return allowed.includes(value);
        },
        message: 'status does not belong to this kind of event',
      },
    },
    // Appointments only. Money in integer cents (MXN).
    feeCents: {
      type: Number,
      default: null,
      min: 0,
      max: FEE_MAX_CENTS,
      validate: { validator: (value: number | null) => value === null || Number.isInteger(value), message: 'feeCents must be an integer' },
    },
    paymentStatus: { type: String, enum: [...PAYMENT_STATUSES, null], default: null },
    paidAt: { type: Date, default: null },
    // One mark per notice rule (see config/reminders): null = still pending.
    reminder: {
      type: new Schema(
        {
          dayBeforeSentAt: { type: Date, default: null },
          twoHoursSentAt: { type: Date, default: null },
          leadSentAt: { type: Date, default: null },
          taskStartSentAt: { type: Date, default: null },
        },
        { _id: false },
      ),
      default: () => ({}),
    },
  },
  { timestamps: true },
);

// Agenda by range.
calendarEventSchema.index({ startAt: 1 });
// Patient history and balance (also serves the purge by patient).
calendarEventSchema.index({ patientId: 1, startAt: -1 });
// Charges: attended and unpaid, paid.
calendarEventSchema.index({ kind: 1, paymentStatus: 1, status: 1, startAt: -1 });

const CalendarEvent = model('CalendarEvent', calendarEventSchema);

export { CalendarEvent };
