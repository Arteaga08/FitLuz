import { User } from '../models/User';
import { AppError } from '../utils/AppError';
import { getPasswordProblems } from '../utils/passwordPolicy';
import type { AuditService } from './auditService';
import type { SessionService } from './sessionService';

type AdminAccountServiceDeps = {
  sessions: Pick<SessionService, 'revokeAll'>;
  audit: Pick<AuditService, 'record'>;
};

type AccountCredentials = { email: string; password: string };

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const assertStrongPassword = (password: string): void => {
  const problems = getPasswordProblems(password);
  if (problems.length > 0) throw new AppError(`La contraseña no cumple las reglas. ${problems.join(' ')}`, 400);
};

const createAdminAccountService = ({ sessions, audit }: AdminAccountServiceDeps) => {
  const findByEmail = async (email: string) => {
    const user = await User.findOne({ email: normalizeEmail(email) });
    if (!user) throw new AppError('No encontramos una cuenta con ese correo.', 404);
    return user;
  };

  // The CRM has exactly one user: the nutritionist. There is no public sign-up.
  const createAdmin = async ({ email, password }: AccountCredentials): Promise<void> => {
    assertStrongPassword(password);
    if (await User.exists({})) throw new AppError('Ya existe una cuenta. Este sistema solo admite una usuaria.', 409);
    const user = await User.create({ email: normalizeEmail(email), password });
    await audit.record({ actorType: 'system', action: 'auth.admin_created', module: 'auth', targetId: user.id });
  };

  // Kills every session at once: the version bump invalidates access tokens and challenges, revokeAll the refresh tokens.
  const resetPassword = async ({ email, password }: AccountCredentials): Promise<void> => {
    assertStrongPassword(password);
    const user = await findByEmail(email);
    user.password = password;
    user.sessionVersion += 1;
    await user.save();
    await sessions.revokeAll(user.id);
    await audit.record({ actorType: 'system', action: 'auth.password_reset', module: 'auth', targetId: user.id });
  };

  // The next login falls back to the enrollment step and the user scans a new QR.
  const resetTwoFactor = async ({ email }: { email: string }): Promise<void> => {
    const user = await findByEmail(email);
    await User.updateOne(
      { _id: user._id },
      {
        $set: { 'twoFactor.enabled': false },
        $unset: {
          'twoFactor.secret': '',
          'twoFactor.enabledAt': '',
          'twoFactor.lastTimeStep': '',
          'twoFactor.failedCodes': '',
          'twoFactor.failedCodesSince': '',
        },
        $inc: { sessionVersion: 1 },
      },
    );
    await sessions.revokeAll(user.id);
    await audit.record({ actorType: 'system', action: 'auth.2fa_reset', module: 'auth', targetId: user.id });
  };

  return { createAdmin, resetPassword, resetTwoFactor };
};

type AdminAccountService = ReturnType<typeof createAdminAccountService>;

export { createAdminAccountService };
export type { AdminAccountService };
