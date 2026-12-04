import type { SettingsService, SettingsPatch } from '../services/settingsService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

const createSettingsController = ({ settingsService }: { settingsService: SettingsService }) => ({
  get: asyncHandler(async (_req, res) => {
    sendResponse(res, { message: 'Ajustes cargados.', data: await settingsService.get() });
  }),
  update: asyncHandler(async (req, res) => {
    const data = await settingsService.update(req.body as SettingsPatch, getActor(req));
    sendResponse(res, { message: 'Ajustes guardados.', data });
  }),
});

export { createSettingsController };
