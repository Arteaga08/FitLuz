import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { sanitizeInput } from '../../src/middlewares/sanitizeInput';

const buildTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use(sanitizeInput);
  app.post('/echo', (req, res) => {
    res.json(req.body ?? null);
  });
  return app;
};

describe('sanitizeInput', () => {
  it('strips script tags from strings at any depth, including arrays', async () => {
    const res = await request(buildTestApp())
      .post('/echo')
      .send({
        name: 'Ana<script>alert(1)</script>',
        items: [{ label: '<img src=x onerror=alert(1)>' }],
        count: 3,
        active: true,
      });
    expect(res.body.name).not.toContain('<script>');
    expect(res.body.items[0].label).not.toContain('<img');
    expect(res.body.count).toBe(3);
    expect(res.body.active).toBe(true);
  });

  it('keeps plain-text fields as typed (their validators reject markup instead)', async () => {
    const res = await request(buildTestApp())
      .post('/echo')
      .send({ notes: 'TA <120/80 & estable', injuries: 'dolor 5 < 7', text: 'Aviso de privacidad' });
    expect(res.body.notes).toBe('TA <120/80 & estable');
    expect(res.body.injuries).toBe('dolor 5 < 7');
    expect(res.body.text).toBe('Aviso de privacidad');
  });

  it('still escapes a plain-text key when it carries an object or array', async () => {
    const res = await request(buildTestApp())
      .post('/echo')
      .send({ notes: [{ label: '<img src=x onerror=alert(1)>' }] });
    expect(res.body.notes[0].label).not.toContain('<img');
  });

  it('leaves credential fields untouched', async () => {
    const password = 'p<a>ss&word"1';
    const res = await request(buildTestApp()).post('/echo').send({ password, token: '<x>' });
    expect(res.body.password).toBe(password);
    expect(res.body.token).toBe('<x>');
  });

  it('handles requests without a body', async () => {
    const res = await request(buildTestApp()).post('/echo');
    expect(res.status).toBe(200);
  });
});

describe('sanitizeInput comparison signs', () => {
  it('keeps < and > as typed in any field when they cannot open a tag', async () => {
    const body = { load: 'RPE >8', goal: '<70 kg', name: 'Press > 5 < 8 reps -> ok', items: [{ rest: '<= 90 s' }] };
    const res = await request(buildTestApp()).post('/echo').send(body);
    expect(res.body).toEqual(body);
  });

  it.each(['<script>x</script>', '< img src=x>', '</iframe>', '<!-- x -->', '<?php'])('still escapes %s', async (value) => {
    const res = await request(buildTestApp()).post('/echo').send({ name: value });
    expect(res.body.name).not.toBe(value);
  });
});

describe('sanitizeInput depth', () => {
  it('rejects more than 32 levels by itself', async () => {
    const res = await request(buildTestApp())
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send(`${'['.repeat(33)}${']'.repeat(33)}`);
    expect(res.status).toBe(400);
  });
});

describe('sanitizeInput cost', () => {
  // A scanner that rereads the string at every space takes seconds here and blocks every other request.
  it.each([
    ['one long tag', `<a b${' '.repeat(40_000)}c>`],
    ['many tags', '<a x '.repeat(8_000)],
  ])('handles %s in time linear in its length', async (_name, value) => {
    const started = performance.now();
    const res = await request(buildTestApp()).post('/echo').send({ name: value });
    expect(res.body.name).not.toContain('<');
    expect(performance.now() - started).toBeLessThan(1000);
  });
});
