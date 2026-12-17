import { generateSecret, generateURI, verify } from 'otplib';
import { TOTP_EPOCH_TOLERANCE_SECONDS } from '../config/auth';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';
import type { FieldCipher } from '../utils/fieldCipher';
import type { AuditService } from './auditService';
import { clearCodeAttempts, reserveCodeAttempt } from './twoFactorAttempts';

type TotpServiceDeps = {
  cipher: FieldCipher;
  issuer: string;
  audit: Pick<AuditService, 'record'>;
  // Current time in epoch seconds. Injectable so tests control the clock.
  now?: () => number;
};

type TotpMeta = { ip?: string | undefined };
type TotpSetup = { secret: string; otpauthUrl: string };

const INVALID_CODE_MESSAGE = 'Ese código no es correcto. Escribe el que muestra tu app en este momento.';
const NO_PENDING_SETUP_MESSAGE = 'No hay una configuración pendiente. Vuelve a empezar desde el inicio de sesión.';
const ALREADY_ACTIVE_MESSAGE = 'La verificación en dos pasos ya está activa.';

// Binds the encrypted secret to its owner, so it cannot be copied to another user's document.
const secretAad = (userId: string): string => `user:${userId}:twoFactor.secret`;

const createTotpService = ({ cipher, issuer, audit, now = () => Math.floor(Date.now() / 1000) }: TotpServiceDeps) => {
  // Returns the matched time step, or null when the code is wrong, malformed or already used.
  // otplib throws on codes that are not 6 digits; for us that is just a wrong code.
  const checkCode = async (secret: string, code: string, afterTimeStep?: number): Promise<number | null> => {
    try {
      const result = await verify({
        secret,
        token: code,
        epoch: now(),
        epochTolerance: TOTP_EPOCH_TOLERANCE_SECONDS,
        ...(afterTimeStep === undefined ? {} : { afterTimeStep }),
      });
      return result.valid && 'timeStep' in result ? result.timeStep : null;
    } catch {
      return null;
    }
  };

  const failCode = async (userId: string, meta: TotpMeta): Promise<never> => {
    await audit.record({
      actorType: 'user',
      actorId: userId,
      action: 'auth.2fa_failed',
      module: 'auth',
      targetId: userId,
      ip: meta.ip,
    });
    throw new AppError(INVALID_CODE_MESSAGE, 401);
  };

  // Step 1 of activation: stores a fresh secret, encrypted, still disabled.
  const setup = async (userId: string): Promise<TotpSetup> => {
    const user = await User.findById(userId);
    if (!user) throw new AppError('Tu sesión ya no es válida. Inicia sesión de nuevo.', 401);
    const secret = generateSecret();
    const result = await User.updateOne(
      { _id: userId, 'twoFactor.enabled': { $ne: true } },
      {
        $set: { 'twoFactor.secret': cipher.encrypt(secret, secretAad(userId)), 'twoFactor.enabled': false },
        $unset: { 'twoFactor.lastTimeStep': '' },
      },
    );
    if (result.matchedCount !== 1) throw new AppError(ALREADY_ACTIVE_MESSAGE, 409);
    return { secret, otpauthUrl: generateURI({ issuer, label: user.email, secret }) };
  };

  // Step 2: only a valid code from the pending secret turns the second factor on.
  const enable = async (userId: string, code: string, meta: TotpMeta): Promise<void> => {
    const user = await User.findById(userId).select('+twoFactor.secret');
    const pendingSecret = user?.twoFactor?.secret;
    if (!user || !pendingSecret || user.twoFactor?.enabled) throw new AppError(NO_PENDING_SETUP_MESSAGE, 409);

    await reserveCodeAttempt(userId, now() * 1000);
    const timeStep = await checkCode(cipher.decrypt(pendingSecret, secretAad(userId)), code);
    if (timeStep === null) return failCode(userId, meta);

    const result = await User.updateOne(
      { _id: userId, 'twoFactor.enabled': { $ne: true } },
      { $set: { 'twoFactor.enabled': true, 'twoFactor.enabledAt': new Date(), 'twoFactor.lastTimeStep': timeStep } },
    );
    if (result.matchedCount !== 1) throw new AppError(NO_PENDING_SETUP_MESSAGE, 409);
    await clearCodeAttempts(userId);
    await audit.record({
      actorType: 'user',
      actorId: userId,
      action: 'auth.2fa_enabled',
      module: 'auth',
      targetId: userId,
      ip: meta.ip,
    });
  };

  // Login: a valid code for an active second factor. Each code works once: the matched time step is
  // claimed atomically, so a replay (or a simultaneous second request) finds the step already used.
  const verifyCode = async (userId: string, code: string, meta: TotpMeta): Promise<void> => {
    const user = await User.findById(userId).select('+twoFactor.secret +twoFactor.lastTimeStep');
    const secret = user?.twoFactor?.enabled ? user.twoFactor.secret : undefined;
    // Reserved before the code is looked at, so simultaneous requests cannot get past the cap.
    if (secret) await reserveCodeAttempt(userId, now() * 1000);
    const timeStep = secret
      ? await checkCode(cipher.decrypt(secret, secretAad(userId)), code, user?.twoFactor?.lastTimeStep ?? undefined)
      : null;

    const claimed =
      timeStep !== null &&
      (
        await User.updateOne(
          {
            _id: userId,
            'twoFactor.enabled': true,
            $or: [{ 'twoFactor.lastTimeStep': { $exists: false } }, { 'twoFactor.lastTimeStep': { $lt: timeStep } }],
          },
          { $set: { 'twoFactor.lastTimeStep': timeStep } },
        )
      ).matchedCount === 1;

    if (!claimed) return failCode(userId, meta);
    await clearCodeAttempts(userId);
  };

  return { setup, enable, verify: verifyCode };
};

type TotpService = ReturnType<typeof createTotpService>;

export { createTotpService };
export type { TotpMeta, TotpService, TotpSetup };
