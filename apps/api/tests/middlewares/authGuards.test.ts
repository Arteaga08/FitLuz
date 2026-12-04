import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createProtect, createRequireChallenge } from '../../src/middlewares/authGuards';
import { createErrorHandler } from '../../src/middlewares/errorHandler';
import { AppError } from '../../src/utils/AppError';

const buildApp = (authService: Parameters<typeof createProtect>[0]['authService']) => {
  const app = express();
  app.use(cookieParser());
  app.get('/protected', createProtect({ authService }), (req, res) => {
    res.json({ userId: req.auth?.userId });
  });
  app.get('/challenge', createRequireChallenge({ authService }, '2fa_challenge'), (req, res) => {
    res.json({ userId: req.challenge?.userId });
  });
  app.use(createErrorHandler({ env: { nodeEnv: 'test' }, logger: { error: vi.fn() } }));
  return app;
};

const makeService = () => ({
  authenticateAccess: vi.fn().mockResolvedValue({ userId: 'user-1' }),
  authenticateChallenge: vi.fn().mockResolvedValue({ userId: 'user-1' }),
});

describe('protect', () => {
  it('answers 401 in plain Spanish when there is no access cookie', async () => {
    const service = makeService();
    const res = await request(buildApp(service)).get('/protected');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ status: 'error', message: 'Inicia sesión para continuar.' });
    expect(service.authenticateAccess).not.toHaveBeenCalled();
  });

  it('puts the user id on the request when the token is valid', async () => {
    const service = makeService();
    const res = await request(buildApp(service)).get('/protected').set('Cookie', 'access_token=good');
    expect(res.status).toBe(200);
    expect(res.body.userId).toBe('user-1');
    expect(service.authenticateAccess).toHaveBeenCalledWith('good');
  });

  it('forwards the error when the token is rejected', async () => {
    const service = makeService();
    service.authenticateAccess.mockRejectedValue(new AppError('Tu sesión ya no es válida. Inicia sesión de nuevo.', 401));
    const res = await request(buildApp(service)).get('/protected').set('Cookie', 'access_token=bad');
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Tu sesión ya no es válida. Inicia sesión de nuevo.');
  });

  it('never accepts the challenge cookie as a session', async () => {
    const service = makeService();
    const res = await request(buildApp(service)).get('/protected').set('Cookie', 'challenge_token=good');
    expect(res.status).toBe(401);
    expect(service.authenticateAccess).not.toHaveBeenCalled();
  });
});

describe('requireChallenge', () => {
  it('answers 401 when the challenge cookie is missing or expired', async () => {
    const service = makeService();
    const res = await request(buildApp(service)).get('/challenge');
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Tu verificación venció. Inicia sesión de nuevo.');
  });

  it('validates the challenge for the expected purpose and exposes the user id', async () => {
    const service = makeService();
    const res = await request(buildApp(service)).get('/challenge').set('Cookie', 'challenge_token=good');
    expect(res.status).toBe(200);
    expect(res.body.userId).toBe('user-1');
    expect(service.authenticateChallenge).toHaveBeenCalledWith('good', '2fa_challenge');
  });

  it('never accepts the access cookie as a challenge', async () => {
    const service = makeService();
    const res = await request(buildApp(service)).get('/challenge').set('Cookie', 'access_token=good');
    expect(res.status).toBe(401);
    expect(service.authenticateChallenge).not.toHaveBeenCalled();
  });
});
