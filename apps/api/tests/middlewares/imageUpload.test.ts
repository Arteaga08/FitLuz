import express from 'express';
import type { RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { EXERCISE_IMAGE_TYPES, LOGO_IMAGE_TYPES } from '../../src/config/library';
import { createErrorHandler } from '../../src/middlewares/errorHandler';
import { createImageUpload } from '../../src/middlewares/imageUpload';
import type { ImageType } from '../../src/config/library';
import { buildImage } from '../helpers/libraryFixtures';

const MB = 1024 * 1024;
const imageOf = buildImage;

const buildApp = (types: readonly ImageType[], field = 'image') => {
  const app = express();
  const respond: RequestHandler = (req, res) => {
    res.json({ received: req.file?.size ?? null, mimetype: req.file?.mimetype ?? null });
  };
  app.put('/upload', createImageUpload({ field, types }), respond);
  app.use(createErrorHandler({ env: { nodeEnv: 'production' }, logger: { error: () => undefined } }));
  return app;
};

describe('createImageUpload', () => {
  const exercises = buildApp(EXERCISE_IMAGE_TYPES);
  const logo = buildApp(LOGO_IMAGE_TYPES, 'logo');

  it('hands a valid image to the route as req.file', async () => {
    const res = await request(exercises).put('/upload').attach('image', imageOf('png', 200), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
    expect(res.body.received).toBe(200);
  });

  it('answers 400 when no file is sent', async () => {
    const res = await request(exercises).put('/upload');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Elige una imagen para subir.');
  });

  it('rejects two files', async () => {
    const res = await request(exercises)
      .put('/upload')
      .attach('image', imageOf('png'), { filename: 'a.png', contentType: 'image/png' })
      .attach('image', imageOf('png'), { filename: 'b.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
  });

  it('rejects text fields next to the file', async () => {
    const res = await request(exercises)
      .put('/upload')
      .field('name', 'inyectado')
      .attach('image', imageOf('png'), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
  });

  it('rejects a file sent under another field name', async () => {
    const res = await request(exercises).put('/upload').attach('other', imageOf('png'), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
  });

  it('rejects a declared MIME type outside the whitelist', async () => {
    const res = await request(exercises).put('/upload').attach('image', imageOf('png'), { filename: 'a.svg', contentType: 'image/svg+xml' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Ese archivo no es una imagen JPG, PNG, WebP o GIF.');
  });

  it('rejects HTML declared as image/png: the real bytes decide', async () => {
    const res = await request(exercises)
      .put('/upload')
      .attach('image', Buffer.from('<html><script>alert(1)</script></html>'), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Ese archivo no es una imagen JPG, PNG, WebP o GIF.');
  });

  it('rejects a real GIF declared as image/png on the logo route (type not allowed there)', async () => {
    const res = await request(logo).put('/upload').attach('logo', imageOf('gif'), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
  });

  it('rejects a GIF on the logo route even when declared as GIF', async () => {
    const res = await request(logo).put('/upload').attach('logo', imageOf('gif'), { filename: 'a.gif', contentType: 'image/gif' });
    expect(res.status).toBe(400);
  });

  it('answers 413 for a PNG over 2 MB', async () => {
    const res = await request(exercises).put('/upload').attach('image', imageOf('png', 2 * MB + 100), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(413);
    expect(res.body.message).toBe('La imagen pesa más de 2 MB.');
  });

  it('lets a 4 MB GIF through on the exercises route', async () => {
    const res = await request(exercises).put('/upload').attach('image', imageOf('gif', 4 * MB), { filename: 'a.gif', contentType: 'image/gif' });
    expect(res.status).toBe(200);
  });

  it('answers 413 for a GIF over 5 MB', async () => {
    const res = await request(exercises).put('/upload').attach('image', imageOf('gif', 5 * MB + 100), { filename: 'a.gif', contentType: 'image/gif' });
    expect(res.status).toBe(413);
  });
});
