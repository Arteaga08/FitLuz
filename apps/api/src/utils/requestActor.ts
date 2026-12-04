import type { Request } from 'express';
import { AppError } from './AppError';

// Who did it and from where; only ids and the IP, never personal data.
type Actor = { actorId: string; ip?: string | undefined };

const getActor = (req: Request): Actor => {
  if (!req.auth) throw new AppError('Inicia sesión para continuar.', 401);
  return { actorId: req.auth.userId, ip: req.ip };
};

export { getActor };
export type { Actor };
