import type { Logger } from '../config/logger';

type AuditEntry = {
  actorId?: string;
  actorType: 'user' | 'system';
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

const redactSnapshot = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(redactSnapshot);
  if (value !== null && typeof value === 'object') {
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

export { createAuditService, redactSnapshot };
export type { AuditEntry };
