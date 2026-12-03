import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { mongoSanitize } from '../../src/middlewares/mongoSanitize';

const buildTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use(mongoSanitize);
  app.post('/echo/:id', (req, res) => {
    res.json({ body: req.body, query: req.query, params: req.params });
  });
  return app;
};

describe('mongoSanitize', () => {
  it('removes operator keys from the body, including nested objects and arrays', async () => {
    const res = await request(buildTestApp())
      .post('/echo/1')
      .send({
        email: { $gt: '' },
        name: 'Ana',
        nested: { 'a.b': 1, keep: 2 },
        items: [{ $where: 'x', ok: true }],
      });
    expect(res.body.body).toEqual({ email: {}, name: 'Ana', nested: { keep: 2 }, items: [{ ok: true }] });
  });

  it('removes prototype pollution keys', async () => {
    const res = await request(buildTestApp())
      .post('/echo/1')
      .set('Content-Type', 'application/json')
      .send('{"__proto__":{"admin":true},"constructor":{"x":1},"safe":1}');
    expect(res.body.body).toEqual({ safe: 1 });
  });

  it('sanitizes the query string in a real Express 5 request', async () => {
    const res = await request(buildTestApp()).post('/echo/1?$where=1&a.b=2&ok=yes').send({});
    expect(res.body.query).toEqual({ ok: 'yes' });
  });
});
