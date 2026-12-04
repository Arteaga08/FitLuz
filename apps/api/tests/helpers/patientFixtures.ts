import { Types } from 'mongoose';
import { vi } from 'vitest';
import type { Env } from '../../src/config/env';
import { AuditLog } from '../../src/models/AuditLog';
import { createAuditService } from '../../src/services/auditService';
import { createJwtService } from '../../src/services/jwtService';
import type { User } from '../../src/models/User';

const TEST_ACTOR = { actorId: new Types.ObjectId().toString(), ip: '127.0.0.1' };

const createSilentLogger = () => ({ error: vi.fn() });

// The real audit service writing to the test database, so tests can assert on AuditLog.
const createTestAudit = () => createAuditService({ write: (entry) => AuditLog.create(entry), logger: createSilentLogger() });

const buildPatientInput = (overrides: Record<string, unknown> = {}) => ({
  firstName: 'María',
  lastName: 'Pérez López',
  phone: '+525512345678',
  email: 'maria@example.com',
  birthDate: new Date('1990-05-14'),
  sex: 'female' as const,
  heightCm: 165,
  goal: 'Bajar de peso',
  tagIds: [] as string[],
  ...overrides,
});

// Valid notice text for tests (the service requires a minimum length).
const NOTICE_TEXT = 'Aviso de privacidad de prueba. '.repeat(5);

// A real access cookie for a user created with createTestUser(), without going through login and TOTP.
const accessCookie = (env: Pick<Env, 'jwtSecret'>, user: Pick<InstanceType<typeof User>, 'id' | 'sessionVersion'>): string =>
  `access_token=${createJwtService({ env }).signAccess(user.id, user.sessionVersion)}`;

export { NOTICE_TEXT, TEST_ACTOR, accessCookie, buildPatientInput, createSilentLogger, createTestAudit };
