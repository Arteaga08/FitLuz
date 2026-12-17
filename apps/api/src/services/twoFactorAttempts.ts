import { TWO_FACTOR_ACCOUNT_LIMIT } from '../config/auth';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';

const TOO_MANY_CODES_MESSAGE = 'Demasiados códigos incorrectos. Espera una hora e intenta de nuevo.';

// Counts the attempt in one atomic update and throws once the account has used them all. The window starts with the
// first attempt, so blocked requests do not extend it.
const reserveCodeAttempt = async (userId: string, nowMs: number): Promise<void> => {
  const expired = {
    $lte: [{ $ifNull: ['$twoFactor.failedCodesSince', new Date(0)] }, new Date(nowMs - TWO_FACTOR_ACCOUNT_LIMIT.windowMs)],
  };
  const user = await User.findOneAndUpdate(
    { _id: userId },
    [
      {
        $set: {
          'twoFactor.failedCodes': { $cond: [expired, 1, { $add: [{ $ifNull: ['$twoFactor.failedCodes', 0] }, 1] }] },
          'twoFactor.failedCodesSince': { $cond: [expired, new Date(nowMs), '$twoFactor.failedCodesSince'] },
        },
      },
    ],
    { returnDocument: 'after', updatePipeline: true },
  ).select('+twoFactor.failedCodes');
  if ((user?.twoFactor?.failedCodes ?? 0) > TWO_FACTOR_ACCOUNT_LIMIT.limit) {
    throw new AppError(TOO_MANY_CODES_MESSAGE, 429);
  }
};

const clearCodeAttempts = async (userId: string): Promise<void> => {
  await User.updateOne({ _id: userId }, { $unset: { 'twoFactor.failedCodes': '', 'twoFactor.failedCodesSince': '' } });
};

export { clearCodeAttempts, reserveCodeAttempt };
