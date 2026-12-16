import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import type { Express, Request, Router } from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import type { Env } from './config/env';
import type { Logger } from './config/logger';
import { getAllowedOrigins } from './config/origins';
import { PRIVACY_NOTICE_BODY_LIMIT } from './config/patients';
import { PLAN_BODY_LIMIT } from './config/plans';
import { TELEGRAM_BODY_LIMIT } from './config/reminders';
import { WORKOUT_BODY_LIMIT } from './config/workoutLog';
import { createClientIp } from './middlewares/clientIp';
import { createErrorHandler } from './middlewares/errorHandler';
import { mongoSanitize } from './middlewares/mongoSanitize';
import { notFound } from './middlewares/notFound';
import { createRateLimiter } from './middlewares/rateLimit';
import { sanitizeInput } from './middlewares/sanitizeInput';
import { hasTelegramSecret } from './middlewares/telegramSecret';
import { createVerifyOrigin } from './middlewares/verifyOrigin';
import { createApiRouter } from './routes';
import { createHealthRouter } from './routes/healthRoutes';

type AppDeps = {
  env: Env;
  logger: Logger;
  isDbReady?: () => boolean;
  apiRouter?: Router;
};

const GLOBAL_RATE_LIMIT = { windowMs: 15 * 60 * 1000, limit: 600 };

// Builds the app without opening a port or connecting to the database (testable with supertest).
const buildApp = ({
  env,
  logger,
  isDbReady = () => mongoose.connection.readyState === 1,
  apiRouter = createApiRouter({ env, logger }),
}: AppDeps): Express => {
  const app = express();
  const allowedOrigins = getAllowedOrigins(env);

  // No proxy header is trusted by Express itself: the visitor IP comes from createClientIp.
  app.set('trust proxy', false);

  app.use(helmet());
  app.use(createClientIp(env.proxySharedSecret));
  app.use(cors({ origin: allowedOrigins, credentials: true }));

  // Health checks sit before body parsing and rate limiting so uptime monitors never get throttled.
  app.use('/api/v1/health', createHealthRouter({ isDbReady }));

  // Header- and IP-based checks run before any body is read, so a rejected request never costs a parse.
  app.use(createVerifyOrigin(allowedOrigins));
  // Telegram sends every person's updates from the same addresses, so the genuine ones do not count here; the webhook
  // has its own limit. Without the secret they count like any request.
  const fromTelegram = (req: Request): boolean =>
    env.telegram !== null &&
    req.path.toLowerCase() === '/api/v1/telegram/webhook' &&
    hasTelegramSecret(req, env.telegram.webhookSecret);
  app.use(createRateLimiter({ ...GLOBAL_RATE_LIMIT, enabled: env.rateLimitEnabled, skip: fromTelegram }));

  // A real privacy notice is longer than 10 kb. This parser runs first on that one route; body-parser then skips the global one.
  app.use('/api/v1/privacy-notices', express.json({ limit: PRIVACY_NOTICE_BODY_LIMIT }));
  // Her own sessions are as big as a patient's. Declared before /me/routines, which is smaller: the first parser wins.
  app.use('/api/v1/me/routines/:routineId/workout-logs', express.json({ limit: WORKOUT_BODY_LIMIT }));
  // Her own routines are plan-sized too; a routine is bigger than 10 kb as well.
  app.use('/api/v1/me/routines', express.json({ limit: PLAN_BODY_LIMIT }));
  // A whole plan is bigger than 10 kb too: same trick for the plan and template routes.
  app.use(
    ['/api/v1/plans', '/api/v1/patients/:id/plans', '/api/v1/routine-templates', '/api/v1/diet-templates'],
    express.json({ limit: PLAN_BODY_LIMIT }),
  );
  // A full workout log, or her comments on it, also goes past 10 kb.
  app.use(['/api/v1/portal/workout-logs', '/api/v1/patients/:id/workout-logs'], express.json({ limit: WORKOUT_BODY_LIMIT }));
  // A long Telegram message escapes past 10 kb; a 413 would make Telegram retry it over and over.
  app.use('/api/v1/telegram/webhook', express.json({ limit: TELEGRAM_BODY_LIMIT }));
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());
  app.use(mongoSanitize);
  app.use(sanitizeInput);

  app.use('/api/v1', apiRouter);

  app.use(notFound);
  app.use(createErrorHandler({ env, logger }));

  return app;
};

export { buildApp };
export type { AppDeps };
