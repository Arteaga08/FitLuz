import type { ErrorRequestHandler } from 'express';
import express from 'express';
import Joi from 'joi';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { validate } from '../../src/middlewares/validate';

const miniErrorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  res.status(err.statusCode ?? 500).json({ message: err.message });
};

const bodySchema = Joi.object({
  name: Joi.string().min(2).required().messages({
    'string.min': 'El nombre debe tener al menos 2 caracteres.',
    'any.required': 'El nombre es obligatorio.',
  }),
  age: Joi.number().integer().min(0),
});

const querySchema = Joi.object({ page: Joi.number().integer().min(1).default(1) });

const buildTestApp = () => {
  const app = express();
  app.use(express.json());
  app.post('/people', validate(bodySchema), (req, res) => {
    res.json(req.body);
  });
  app.get('/people', validate(querySchema, 'query'), (req, res) => {
    res.json(req.query);
  });
  app.use(miniErrorHandler);
  return app;
};

describe('validate', () => {
  it('passes valid data and strips unknown fields (anti mass-assignment)', async () => {
    const res = await request(buildTestApp()).post('/people').send({ name: 'Ana', age: '30', role: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ name: 'Ana', age: 30 });
  });

  it('answers 400 with concrete Spanish messages', async () => {
    const res = await request(buildTestApp()).post('/people').send({ name: 'A' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('El nombre debe tener al menos 2 caracteres.');
  });

  it('answers 400 (not 500) when the body is missing', async () => {
    const res = await request(buildTestApp()).post('/people');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('El nombre es obligatorio.');
  });

  it('validates and converts the query string', async () => {
    const res = await request(buildTestApp()).get('/people?page=3&hack=1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ page: 3 });
    const defaulted = await request(buildTestApp()).get('/people');
    expect(defaulted.body).toEqual({ page: 1 });
  });
});

describe('validate with lists', () => {
  const listApp = () => {
    const app = express();
    app.use(express.json());
    const item = Joi.object({ reps: Joi.number().required() });
    app.post('/sets', validate(Joi.object({ sets: Joi.array().items(item).max(3).required() })), (req, res) => {
      res.json(req.body);
    });
    app.use(miniErrorHandler);
    return app;
  };

  it('stops at the first bad item, so a huge list costs no more than its first error', async () => {
    const res = await request(listApp()).post('/sets').send({ sets: [{}, {}, {}] });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('"sets[0].reps" is required');
  });
});
