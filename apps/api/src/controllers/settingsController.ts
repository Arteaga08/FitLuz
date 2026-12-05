import type { SettingsLogoService } from '../services/settingsLogoService';
import type { SettingsService, SettingsPatch } from '../services/settingsService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

type SettingsControllerDeps = { settingsService: SettingsService; settingsLogoService: SettingsLogoService };

const createSettingsController = ({ settingsService, settingsLogoService }: SettingsControllerDeps) => ({
  get: asyncHandler(async (_req, res) => {
    sendResponse(res, { message: 'Ajustes cargados.', data: await settingsService.get() });
  }),
  update: asyncHandler(async (req, res) => {
    const data = await settingsService.update(req.body as SettingsPatch, getActor(req));
    sendResponse(res, { message: 'Ajustes guardados.', data });
  }),
  setLogo: asyncHandler(async (req, res) => {
    // imageUpload guarantees a verified file; this only narrows the type.
    if (!req.file) throw new AppError('Elige una imagen para subir.', 400);
    sendResponse(res, { message: 'Logo actualizado.', data: await settingsLogoService.setLogo(req.file, getActor(req)) });
  }),
  removeLogo: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Logo eliminado.', data: await settingsLogoService.removeLogo(getActor(req)) });
  }),
});

export { createSettingsController };
