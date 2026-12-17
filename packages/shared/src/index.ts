type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  pages: number;
};

type ApiResponse<T = unknown> = {
  status: 'success' | 'error';
  message: string;
  data?: T;
  meta?: PaginationMeta;
};

// What the login endpoint asks the client to do next.
type AuthNextStep = 'verify' | 'setup';

// Shape returned by GET /auth/me.
type AuthUser = {
  id: string;
  email: string;
  twoFactorEnabled: boolean;
};

type PatientStatus = 'active' | 'inactive';
type PatientSex = 'female' | 'male' | 'other';
// pending: never accepted · accepted: accepted the current notice · renewal_required: accepted an older version.
type ConsentStatus = 'pending' | 'accepted' | 'renewal_required';

type TagDto = { id: string; name: string; color: string };

// The look of the owner's panel. Ultravioleta is the default.
type ThemeId = 'ultravioleta' | 'carmin' | 'tiza';

type SettingsDto = {
  practitionerName: string;
  clinicName: string;
  primaryColor: string | null;
  defaultFeeCents: number;
  waMessageTemplate: string;
  // Hour (0-23, app time zone) of the daily Telegram digest.
  dailyDigestHour: number;
  appointmentLeadMinutes: number;
  logo: string | null;
  theme: ThemeId;
};

// The practitioner's own Telegram chat. The chat id never leaves the server.
type TelegramStatusDto = { configured: boolean; linked: boolean; linkedAt: string | null };
type TelegramLinkDto = { url: string; expiresAt: string };
type WhatsappLinkDto = { url: string };

// When each notice of an event was sent; null = not sent yet.
type ReminderStatesDto = {
  dayBeforeSentAt: string | null;
  twoHoursSentAt: string | null;
  leadSentAt: string | null;
  taskStartSentAt: string | null;
};

// Categories (muscle groups) and equipment share one shape: both are lists the practitioner edits.
// isCustom is false for the ones created by seed-defaults.
type LibraryTermDto = { id: string; name: string; active: boolean; isCustom: boolean };

// How an exercise is measured: reps and weight (default), or time in seconds.
type ExerciseMeasure = 'reps_weight' | 'time';

type ExerciseDto = {
  id: string;
  name: string;
  measure: ExerciseMeasure;
  categoryId: string;
  categoryName: string;
  equipmentId: string;
  equipmentName: string;
  // Public URL of the photo; the storage public id never leaves the server.
  imageUrl: string | null;
  isCustom: boolean;
  active: boolean;
};

type FoodDto = { id: string; name: string; defaultPortion: string };

type PatientSummary = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  goal: string;
  status: PatientStatus;
  tagIds: string[];
  consentStatus: ConsentStatus;
  createdAt: string;
};

type ClinicalValues = { injuries: string; allergies: string; conditions: string; notes: string };

type PatientDetail = PatientSummary &
  ClinicalValues & {
    birthDate: string;
    sex: PatientSex;
    heightCm: number;
    consent: { noticeVersion: number; acceptedAt: string } | null;
  };

type PrivacyNoticeDto = { version: number; text: string; hash: string; publishedAt: string };
type PrivacyNoticeListItem = { version: number; hash: string; publishedAt: string };
type PublicNoticeView = {
  clinicName: string;
  notice: { version: number; text: string; publishedAt: string };
};
type ConsentLinkDto = { url: string; expiresAt: string };
type ConsentDto = { noticeVersion: number; noticeHash: string; acceptedAt: string; ip: string | null; userAgent: string | null };

type BuiltinMetricKey =
  | 'weightKg'
  | 'bmi'
  | 'bodyFatPct'
  | 'visceralFat'
  | 'muscleMassKg'
  | 'musclePct'
  | 'bodyAge'
  | 'basalMetabolismKcal'
  | 'dailyCaloriesKcal'
  | 'waistCm'
  | 'abdomenCm'
  | 'hipCm'
  | 'chestCm'
  | 'armCm'
  | 'thighCm'
  | 'calfCm';

type BuiltinMetricDto = { key: BuiltinMetricKey; label: string; unit: string; computed: boolean };
type MetricDefinitionDto = { id: string; label: string; unit: string; active: boolean };
type MetricCatalogDto = { builtin: BuiltinMetricDto[]; custom: MetricDefinitionDto[] };

type CustomValue = { definitionId: string; value: number };

// What is stored (encrypted) for one measurement. bmi and heightCmSnapshot are always set by the server.
type MeasurementValues = {
  weightKg: number;
  bmi: number;
  heightCmSnapshot: number;
  bodyFatPct?: number;
  visceralFat?: number;
  muscleMassKg?: number;
  musclePct?: number;
  bodyAge?: number;
  basalMetabolismKcal?: number;
  dailyCaloriesKcal?: number;
  waistCm?: number;
  abdomenCm?: number;
  hipCm?: number;
  chestCm?: number;
  armCm?: number;
  thighCm?: number;
  calfCm?: number;
  custom: CustomValue[];
  notes: string;
};

type MeasurementDto = MeasurementValues & {
  id: string;
  patientId: string;
  // Calendar day, YYYY-MM-DD.
  date: string;
  createdAt: string;
  updatedAt: string;
};

type SeriesPoint = { date: string; value: number };
type SeriesDto = { metric: { key: string; label: string; unit: string }; points: SeriesPoint[] };

type ComparisonRow = {
  key: string;
  label: string;
  unit: string;
  fromValue: number | null;
  toValue: number | null;
  diff: number | null;
};
type ComparisonDto = { from: string; to: string; rows: ComparisonRow[] };

type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
type PlanStatus = 'draft' | 'active' | 'archived';

// warmup = approach set; failure = taken to failure; drop = drop set.
type SetType = 'warmup' | 'working' | 'failure' | 'drop';
// Reps and load stay free text: a target can be "8-12" and a load "banda roja".
// durationSeconds is the target of a `time` exercise (reps and load stay empty); null for reps_weight.
type RoutineSet = { type: SetType; reps: string; load: string; durationSeconds: number | null };

// The three names are copied from the library by the server on every write, so a plan reads the same after the
// exercise is renamed or archived.
type RoutineExercise = {
  exerciseId: string;
  nameSnapshot: string;
  categoryNameSnapshot: string;
  equipmentNameSnapshot: string;
  // Snapshot of the exercise's measure, copied next to the names.
  measure: ExerciseMeasure;
  series: RoutineSet[];
  // Whole seconds; null = not said (0 is a real rest: a superset).
  rest: number | null;
  notes: string;
};
type RoutineSession = { title: string; exercises: RoutineExercise[] };
type RoutineDay = RoutineSession & { weekday: Weekday };
// session null = rest day for that date of that week.
type RoutineOverride = { weekNumber: number; weekday: Weekday; session: RoutineSession | null };
type RoutineContent = { baseWeek: RoutineDay[]; overrides: RoutineOverride[] };

type DietItem = { foodName: string; portion: string };
// dish: what the meal is ("Avocado toast"). Optional: plans saved before it do not have it.
type DietMeal = { name: string; dish?: string; items: DietItem[]; notes: string };
type DietDay = { weekday: Weekday; meals: DietMeal[] };
type DietContent = { days: DietDay[]; notes: string };

// What is stored (encrypted) for one plan.
type PlanContent = { routine: RoutineContent; diet: DietContent };

type PlanSummary = {
  id: string;
  patientId: string;
  title: string;
  // Calendar days, YYYY-MM-DD.
  startDate: string;
  endDate: string;
  status: PlanStatus;
  weekCount: number;
  // Active and past its end date (in the app time zone).
  isExpired: boolean;
  copiedFromPlanId: string | null;
  createdAt: string;
};

type PlanDetail = PlanSummary &
  PlanContent & { templateRefs: { routineTemplateId: string | null; dietTemplateId: string | null } };

type ResolvedDay = { date: string; weekday: Weekday; session: RoutineSession | null; isOverride: boolean };
type ResolvedWeekDto = { weekNumber: number; startDate: string; endDate: string; days: ResolvedDay[] };

type RoutineTemplateDto = { id: string; name: string; baseWeek: RoutineDay[] };
type DietTemplateDto = { id: string; name: string; days: DietDay[]; notes: string };

type CalendarEventKind = 'appointment' | 'task';
type AppointmentStatus = 'pending_confirmation' | 'confirmed' | 'attended' | 'cancelled' | 'no_show';
type TaskStatus = 'open' | 'done';
type EventStatus = AppointmentStatus | TaskStatus;
// Payments happen outside the app: this only records whether the fee was collected.
type PaymentStatus = 'paid' | 'pending';

type CalendarLabelDto = { id: string; name: string; color: string; active: boolean; isCustom: boolean };

type CalendarEventDto = {
  id: string;
  kind: CalendarEventKind;
  labelId: string;
  patientId: string | null;
  // Full name of the patient; null when the event has none.
  patientName: string | null;
  title: string;
  notes: string;
  // UTC instants (ISO 8601). A task without a time is allDay: startAt is midnight of its day in the app time zone.
  startAt: string;
  endAt: string | null;
  allDay: boolean;
  // The calendar day of startAt in the app time zone, YYYY-MM-DD.
  date: string;
  status: EventStatus;
  // Appointments only; null on tasks.
  feeCents: number | null;
  paymentStatus: PaymentStatus | null;
  paidAt: string | null;
  reminders: ReminderStatesDto;
  createdAt: string;
};

type ChargeDto = {
  eventId: string;
  patientId: string;
  patientName: string;
  startAt: string;
  status: AppointmentStatus;
  feeCents: number;
  paymentStatus: PaymentStatus;
  paidAt: string | null;
};
type ChargeList = { items: ChargeDto[]; meta: PaginationMeta; pendingCents: number };
type PatientBalanceDto = { pendingCents: number; pendingCount: number };

// Home: what needs attention today. `date` is the calendar day in the app time zone, YYYY-MM-DD.
type PlanToRenewDto = {
  planId: string;
  patientId: string;
  patientName: string;
  title: string;
  endDate: string;
  isExpired: boolean;
};
type OverviewDto = {
  date: string;
  appointments: CalendarEventDto[];
  tasks: CalendarEventDto[];
  pendingCharges: { items: ChargeDto[]; count: number; totalCents: number };
  plansToRenew: PlanToRenewDto[];
};

// 'none' = she never invited this patient.
type PortalAccessStatus = 'none' | 'invited' | 'active' | 'locked' | 'revoked' | 'ended';
// Why the system closed an access on its own. Any of them needs a new invitation.
type PortalEndReason = 'expired' | 'patient_inactive' | 'consent';
type PortalAccessDto = {
  status: PortalAccessStatus;
  endReason: PortalEndReason | null;
  // True when the invitation or the access window already ran out.
  isExpired: boolean;
  invitationExpiresAt: string | null;
  accessExpiresAt: string | null;
  lastLoginAt: string | null;
};
type PortalInvitationDto = { url: string; expiresAt: string };
// What the personal link asks for: a new PIN the first time, the PIN afterwards.
type PortalLinkStepDto = { step: 'create' | 'pin' };
type PortalMeDto = { firstName: string; accessExpiresAt: string };

// "Mi plan": the active plan, read only. Nothing of the owner's bookkeeping (ids, status, templates).
type PortalPlanDto = {
  title: string;
  // Calendar days, YYYY-MM-DD.
  startDate: string;
  endDate: string;
  diet: DietContent;
  routine: RoutineContent;
};

// "Mi resumen". An appointment never carries its title, notes or fee.
type PortalAppointment = {
  startAt: string;
  endAt: string | null;
  allDay: boolean;
  labelName: string | null;
  status: AppointmentStatus;
};
type PortalSummaryMetricKey = Extract<
  BuiltinMetricKey,
  | 'weightKg'
  | 'bodyFatPct'
  | 'visceralFat'
  | 'bmi'
  | 'musclePct'
  | 'basalMetabolismKcal'
  | 'waistCm'
  | 'abdomenCm'
  | 'hipCm'
>;
// value = the most recent one; change = against the first one, null with a single record.
type PortalMetric = { value: number; change: number | null };
type PortalMeasurements = {
  firstDate: string | null;
  latestDate: string | null;
  metrics: Record<PortalSummaryMetricKey, PortalMetric | null>;
};
// The last 30 calendar days. exercisesProgressed is out of exercisesCompared.
type PortalTraining = {
  from: string;
  to: string;
  workouts: number;
  exercisesProgressed: number;
  exercisesCompared: number;
  volumeKg: number;
  // Minutes of the `time` exercises, apart from the volume.
  timeMinutes: number;
};
type PortalSummaryDto = {
  firstName: string;
  goal: string;
  nextAppointment: PortalAppointment | null;
  lastAppointment: PortalAppointment | null;
  measurements: PortalMeasurements;
  training: PortalTraining;
};
type PortalWeekDto = { today: string; weekCount: number; week: ResolvedWeekDto };

// What is stored (encrypted) for one day of the workout log. The patient writes reps, weight, RER (rir, 0 to 5) and
// notes, and ticks a set (done); only she writes coachComment. The server sets type (from the plan) and extra (a set
// that is not in the plan). Send each id back when correcting: it is what keeps a comment on its set.
type WorkoutSet = {
  id: string;
  type: SetType;
  extra: boolean;
  done: boolean;
  reps?: number;
  weightKg?: number;
  // Whole seconds (0 to 7200). A `time` exercise logs this and RER; a `reps_weight` one logs reps and weight instead.
  durationSeconds?: number;
  rir?: number;
  note?: string;
  coachComment?: string;
};
// measure is a snapshot taken when the exercise is first logged; logs saved before it read as reps_weight.
type WorkoutExercise = {
  id: string;
  exerciseId: string;
  nameSnapshot: string;
  measure: ExerciseMeasure;
  sets: WorkoutSet[];
  note?: string;
  coachComment?: string;
};
type WorkoutContent = { sessionTitle: string; exercises: WorkoutExercise[] };

// Computed on every read, never stored. A set is compared with the one of the same number in the previous log.
type SetChange = 'up' | 'same' | 'down' | 'extra';
type ExerciseResult = 'progressed' | 'same' | 'regressed';
type PreviousSet = { reps?: number; weightKg?: number; durationSeconds?: number; rir?: number };
type SetProgress = { setId: string; change: SetChange | null; previous: PreviousSet | null };
type ExerciseProgress = { entryId: string; result: ExerciseResult | null; sets: SetProgress[] };
type WorkoutSummary = {
  setCount: number;
  // Volume comes only from reps_weight exercises; the minutes of the time ones are counted apart.
  volumeKg: number;
  timeMinutes: number;
  previousVolumeKg: number | null;
  volumeDiffKg: number | null;
  progressedCount: number;
  durationMinutes: number | null;
  exercises: ExerciseProgress[];
};

// date and sessionDay are calendar days, YYYY-MM-DD. Send version back when saving: an old one gets a 409.
// startedAt and finishedAt are the first and the last tick (ISO), set by the system; null while there is none.
type WorkoutLogDto = WorkoutContent & {
  id: string;
  date: string;
  sessionDay: string;
  version: number;
  updatedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  summary: WorkoutSummary;
  // The videos of its exercises that are ready or already gone, never an upload in progress. No urls.
  videos: WorkoutVideoDto[];
};

// A video of one exercise of a log. Dates are ISO instants, null until the upload is confirmed. Never the object key
// or a url: those are asked for one video at a time and expire in 10 minutes.
type WorkoutVideoStatus = 'pending' | 'ready' | 'expired';
type WorkoutVideoDto = {
  id: string;
  entryId: string;
  status: WorkoutVideoStatus;
  readyAt: string | null;
  expiresAt: string | null;
};

// The owner's private notebook (B11). Her routines are hers alone: a name, the days they fall on (several routines can
// share a day) and exercises shaped like a plan's. today is the calendar day of the app time zone ("Toca hoy").
type OwnerRoutineDto = { id: string; name: string; weekdays: Weekday[]; exercises: RoutineExercise[]; updatedAt: string };
type OwnerRoutineListDto = { today: string; routines: OwnerRoutineDto[] };

// Her log has no comments and no video. extra on an exercise marks one that is not in the routine: it is added for that
// session only, and it has no previous time to compare with. Each set is one of hers: type is what she picked.
type OwnerWorkoutSet = Omit<WorkoutSet, 'coachComment'>;
type OwnerWorkoutExercise = {
  id: string;
  exerciseId: string;
  nameSnapshot: string;
  measure: ExerciseMeasure;
  extra: boolean;
  sets: OwnerWorkoutSet[];
  note?: string;
};
// One log per routine and day. Each exercise is compared with the last time she did that same exercise, in any routine.
type OwnerWorkoutLogDto = {
  id: string;
  routineId: string;
  date: string;
  version: number;
  updatedAt: string;
  sessionTitle: string;
  exercises: OwnerWorkoutExercise[];
  startedAt: string | null;
  finishedAt: string | null;
  summary: WorkoutSummary;
};

export type {
  ApiResponse,
  AppointmentStatus,
  AuthNextStep,
  AuthUser,
  BuiltinMetricDto,
  BuiltinMetricKey,
  CalendarEventDto,
  CalendarEventKind,
  CalendarLabelDto,
  ChargeDto,
  ChargeList,
  ClinicalValues,
  ComparisonDto,
  ComparisonRow,
  ConsentDto,
  ConsentLinkDto,
  ConsentStatus,
  CustomValue,
  DietContent,
  DietDay,
  DietItem,
  DietMeal,
  DietTemplateDto,
  EventStatus,
  ExerciseDto,
  ExerciseMeasure,
  ExerciseProgress,
  ExerciseResult,
  FoodDto,
  LibraryTermDto,
  MeasurementDto,
  MeasurementValues,
  MetricCatalogDto,
  MetricDefinitionDto,
  OverviewDto,
  OwnerRoutineDto,
  OwnerRoutineListDto,
  OwnerWorkoutExercise,
  OwnerWorkoutLogDto,
  OwnerWorkoutSet,
  PaginationMeta,
  PatientBalanceDto,
  PatientDetail,
  PatientSex,
  PatientStatus,
  PatientSummary,
  PaymentStatus,
  PlanContent,
  PlanDetail,
  PlanStatus,
  PlanSummary,
  PlanToRenewDto,
  PortalAccessDto,
  PortalAccessStatus,
  PortalEndReason,
  PortalInvitationDto,
  PortalLinkStepDto,
  PortalAppointment,
  PortalMeasurements,
  PortalMeDto,
  PortalMetric,
  PortalPlanDto,
  PortalSummaryDto,
  PortalSummaryMetricKey,
  PortalTraining,
  PortalWeekDto,
  PreviousSet,
  PrivacyNoticeDto,
  PrivacyNoticeListItem,
  PublicNoticeView,
  ReminderStatesDto,
  ResolvedDay,
  ResolvedWeekDto,
  RoutineContent,
  RoutineDay,
  RoutineExercise,
  RoutineOverride,
  RoutineSession,
  RoutineSet,
  SetChange,
  SetProgress,
  SetType,
  RoutineTemplateDto,
  SeriesDto,
  SeriesPoint,
  SettingsDto,
  TagDto,
  TaskStatus,
  TelegramLinkDto,
  TelegramStatusDto,
  ThemeId,
  Weekday,
  WorkoutContent,
  WorkoutExercise,
  WorkoutLogDto,
  WorkoutSet,
  WorkoutSummary,
  WorkoutVideoDto,
  WorkoutVideoStatus,
  WhatsappLinkDto,
};
