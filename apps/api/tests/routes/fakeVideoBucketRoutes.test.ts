import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createVideoKey } from '../../src/integrations/videoStorage/videoStoragePort';
import { MP4_BYTES, buildVideoApp } from '../helpers/videoHttp';
import type { VideoContext } from '../helpers/videoHttp';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('fake_video_bucket_routes_test');

const idOf = (key: string) => key.split('/')[1];
const pathOf = (url: string) => new URL(url).pathname;

// What the browser would do with the signed url it was given.
const signed = async (ctx: VideoContext, sizeBytes = MP4_BYTES.length) => {
  const key = createVideoKey();
  const { url } = await ctx.storage.signUpload({ key, contentType: 'video/mp4', sizeBytes });
  return { key, path: pathOf(url) };
};

describe('the fake bucket route (development and test only)', () => {
  it('takes the PUT the signed url was made for and keeps the object', async () => {
    const ctx = await buildVideoApp();
    const { key, path } = await signed(ctx);
    expect(path).toBe(`/api/v1/dev/video-bucket/${idOf(key)}`);
    const res = await request(ctx.app).put(path).set('Content-Type', 'video/mp4').send(MP4_BYTES);
    expect(res.status).toBe(200);
    await expect(ctx.storage.head(key)).resolves.toEqual({ sizeBytes: MP4_BYTES.length, contentType: 'video/mp4' });
  });

  it('refuses what the signature did not cover, like R2 would', async () => {
    const ctx = await buildVideoApp();
    const { key, path } = await signed(ctx);
    expect((await request(ctx.app).put(path).set('Content-Type', 'video/webm').send(MP4_BYTES)).status).toBe(403);
    expect((await request(ctx.app).put(path).set('Content-Type', 'video/mp4').send(Buffer.concat([MP4_BYTES, Buffer.alloc(1)]))).status).toBe(403);
    expect(ctx.storage.bucket.keys()).toEqual([]);
    expect(key).toBeTruthy();
  });

  it('refuses a key nobody asked to upload, and a malformed one', async () => {
    const ctx = await buildVideoApp();
    const stranger = `/api/v1/dev/video-bucket/${idOf(createVideoKey())}`;
    expect((await request(ctx.app).put(stranger).set('Content-Type', 'video/mp4').send(MP4_BYTES)).status).toBe(403);
    expect((await request(ctx.app).put('/api/v1/dev/video-bucket/..%2Fx').set('Content-Type', 'video/mp4').send(MP4_BYTES)).status).toBe(404);
  });

  it('serves the object back for playing in development', async () => {
    const ctx = await buildVideoApp();
    const { path } = await signed(ctx);
    await request(ctx.app).put(path).set('Content-Type', 'video/mp4').send(MP4_BYTES);
    const res = await request(ctx.app).get(path).buffer(true).parse((r, done) => {
      const chunks: Buffer[] = [];
      r.on('data', (chunk: Buffer) => chunks.push(chunk));
      r.on('end', () => done(null, Buffer.concat(chunks)));
    });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('video/mp4');
    expect(res.body).toEqual(MP4_BYTES);
    expect((await request(ctx.app).get(`/api/v1/dev/video-bucket/${idOf(createVideoKey())}`)).status).toBe(404);
  });

  it('does not exist with real R2 credentials', async () => {
    const ctx = await buildVideoApp({ R2_ACCOUNT_ID: 'a'.repeat(32), R2_ACCESS_KEY_ID: 'AKIDEXAMPLE', R2_SECRET_ACCESS_KEY: 's'.repeat(40), R2_BUCKET: 'fitluz-videos' });
    const { path } = await signed(ctx);
    expect((await request(ctx.app).put(path).set('Content-Type', 'video/mp4').send(MP4_BYTES)).status).toBe(404);
  });
});
