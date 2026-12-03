import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendResponse } from '../utils/sendResponse';

type HealthControllerDeps = {
  isDbReady: () => boolean;
};

const createHealthController = ({ isDbReady }: HealthControllerDeps) => {
  // Liveness: the process is up. Never touches the database.
  const live = asyncHandler(async (_req, res) => {
    sendResponse(res, { message: 'Servicio activo.' });
  });

  // Readiness: the database is connected.
  const ready = asyncHandler(async (_req, res) => {
    if (!isDbReady()) throw new AppError('El servicio todavía no está listo.', 503);
    sendResponse(res, { message: 'Servicio listo.' });
  });

  return { live, ready };
};

export { createHealthController };
