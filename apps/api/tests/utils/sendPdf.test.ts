import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { sendPdf } from '../../src/utils/sendPdf';

describe('sendPdf', () => {
  it('sends the bytes as a download that is never cached', async () => {
    const app = express();
    app.get('/', (_req, res) => sendPdf(res, { pdf: Buffer.from('%PDF-test'), filename: 'plan-2026-12-07.pdf' }));
    const response = await request(app).get('/');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('application/pdf');
    expect(response.headers['content-disposition']).toBe('attachment; filename="plan-2026-12-07.pdf"');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(Buffer.from(response.body).toString()).toBe('%PDF-test');
  });
});
