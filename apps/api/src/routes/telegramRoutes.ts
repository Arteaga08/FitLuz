import { Router } from 'express';
import type { RequestHandler } from 'express';
import { TELEGRAM_WEBHOOK_RATE_LIMIT } from '../config/reminders';
import { createTelegramController } from '../controllers/telegramController';
import { createRateLimiter } from '../middlewares/rateLimit';
import { createTelegramSecret } from '../middlewares/telegramSecret';
import type { TelegramLinkService } from '../services/telegramLinkService';
import type { TelegramWebhookService } from '../services/telegramWebhookService';
import { noStore } from './noStore';

type TelegramRoutesDeps = {
  telegramLinkService: TelegramLinkService;
  telegramWebhookService: TelegramWebhookService;
  protect: RequestHandler;
  webhookSecret: string | null;
  rateLimitEnabled: boolean;
};

// /webhook has no session (Telegram calls it): its guard is the secret header.
const createTelegramRouter = ({ protect, webhookSecret, rateLimitEnabled, ...services }: TelegramRoutesDeps): Router => {
  const router = Router();
  const controller = createTelegramController(services);
  const webhookLimiter = createRateLimiter({ ...TELEGRAM_WEBHOOK_RATE_LIMIT, enabled: rateLimitEnabled });
  router.post('/webhook', noStore, webhookLimiter, createTelegramSecret(webhookSecret), controller.webhook);
  router.get('/', protect, noStore, controller.status);
  router.post('/link', protect, noStore, controller.createLink);
  router.delete('/link', protect, noStore, controller.unlink);
  return router;
};

export { createTelegramRouter };
