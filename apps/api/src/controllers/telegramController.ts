import type { TelegramLinkService } from '../services/telegramLinkService';
import type { TelegramUpdate, TelegramWebhookService } from '../services/telegramWebhookService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';
import { telegramUpdateSchema } from '../validators/telegramValidators';

type TelegramControllerDeps = { telegramLinkService: TelegramLinkService; telegramWebhookService: TelegramWebhookService };

const createTelegramController = ({ telegramLinkService, telegramWebhookService }: TelegramControllerDeps) => ({
  status: asyncHandler(async (_req, res) => {
    sendResponse(res, { message: 'Telegram cargado.', data: await telegramLinkService.status() });
  }),
  createLink: asyncHandler(async (req, res) => {
    sendResponse(res, { statusCode: 201, message: 'Enlace de Telegram listo.', data: await telegramLinkService.createLink(getActor(req)) });
  }),
  unlink: asyncHandler(async (req, res) => {
    await telegramLinkService.unlink('user', { actor: getActor(req) });
    sendResponse(res, { message: 'Telegram desvinculado.' });
  }),
  // Always 200 once the secret matched, even for useless updates: Telegram retries anything else.
  webhook: asyncHandler(async (req, res) => {
    const { value, error } = telegramUpdateSchema.validate(req.body ?? {}, { stripUnknown: true });
    if (!error) await telegramWebhookService.handle(value as TelegramUpdate);
    res.status(200).json({ ok: true });
  }),
});

export { createTelegramController };
