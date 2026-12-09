import type { Logger } from '../config/logger';

type AuditEntry = {
  actorId?: string;
  actorType: 'user' | 'system' | 'patient';
  action: string;
  module: string;
  targetId?: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
};

type AuditServiceDeps = {
  write: (entry: AuditEntry) => Promise<unknown>;
  logger: Pick<Logger, 'error'>;
};

// Safety net: snapshots must never carry secrets, personal data or clinical fields.
// Callers should still pass minimal snapshots (ids and status changes).
const REDACTED_KEYS = new Set([
  'password',
  'token',
  'refreshToken',
  'secret',
  'twoFactorSecret',
  'email',
  'phone',
  'firstName',
  'lastName',
  'birthDate',
  'telegram',
  'injuries',
  'allergies',
  'conditions',
  'notes',
]);

// Dates, ObjectIds, Buffers and other class instances must pass through untouched.
const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const redactSnapshot = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(redactSnapshot);
  if (isPlainObject(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value)) {
      if (!REDACTED_KEYS.has(key)) result[key] = redactSnapshot(nested);
    }
    return result;
  }
  return value;
};

const createAuditService = ({ write, logger }: AuditServiceDeps) => {
  // Best-effort: a failed audit write is logged but never blocks the audited operation.
  const record = async (entry: AuditEntry): Promise<void> => {
    try {
      await write({ ...entry, before: redactSnapshot(entry.before), after: redactSnapshot(entry.after) });
    } catch {
      logger.error({ action: entry.action, module: entry.module }, 'Audit log write failed');
    }
  };
  return { record };
};

type AuditService = ReturnType<typeof createAuditService>;

export { createAuditService, redactSnapshot };
export type { AuditEntry, AuditService };
