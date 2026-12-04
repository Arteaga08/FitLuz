import { PassThrough } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { createCloudinaryStorage } from '../../src/integrations/storage/cloudinaryStorage';
import type { CloudinaryClient } from '../../src/integrations/storage/cloudinaryStorage';
import { createStorage } from '../../src/integrations/storage/createStorage';
import { createStubStorage } from '../../src/integrations/storage/stubStorage';
import { createTestEnv } from '../helpers/testEnv';

const SECRET = 'cloud-secret-that-must-not-leak';
const silentLogger = () => ({ error: vi.fn(), warn: vi.fn() });

type UploadCallback = (error: unknown, result?: unknown) => void;

// Fake Cloudinary client: records the options and answers through the upload_stream callback.
const fakeClient = (outcome: { error?: unknown; result?: unknown } = {}) => {
  const received: { options?: Record<string, unknown>; body: Buffer[] } = { body: [] };
  const destroy = vi.fn(async (_publicId: string, _options?: Record<string, unknown>) => ({ result: 'ok' }));
  const client: CloudinaryClient = {
    uploader: {
      upload_stream: (options: Record<string, unknown>, callback: UploadCallback) => {
        received.options = options;
        const stream = new PassThrough();
        stream.on('data', (chunk: Buffer) => received.body.push(chunk));
        stream.on('end', () => {
          if (outcome.error) callback(outcome.error);
          else callback(undefined, outcome.result ?? { secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/exercises/abc.png', public_id: 'exercises/abc' });
        });
        return stream;
      },
      destroy,
    },
  };
  return { client, received, destroy };
};

describe('createCloudinaryStorage', () => {
  it('uploads the buffer with restrictive options and returns the secure url and public id', async () => {
    const { client, received } = fakeClient();
    const storage = createCloudinaryStorage({ client, logger: silentLogger() });
    const result = await storage.upload(Buffer.from('image-bytes'), { folder: 'exercises' });

    expect(result).toEqual({
      url: 'https://res.cloudinary.com/demo/image/upload/v1/exercises/abc.png',
      publicId: 'exercises/abc',
    });
    expect(Buffer.concat(received.body).toString()).toBe('image-bytes');
    expect(received.options).toMatchObject({
      folder: 'exercises',
      resource_type: 'image',
      allowed_formats: ['jpg', 'png', 'webp', 'gif'],
      unique_filename: true,
      overwrite: false,
      timeout: 30_000,
    });
  });

  it('turns a provider error into a generic 502 without leaking its message', async () => {
    const providerError = { name: 'Error', http_code: 401, message: `Invalid api_secret ${SECRET}` };
    const logger = silentLogger();
    const storage = createCloudinaryStorage({ client: fakeClient({ error: providerError }).client, logger });

    const failure = await storage.upload(Buffer.from('x'), { folder: 'branding' }).catch((error: unknown) => error);

    expect(failure).toMatchObject({ statusCode: 502, message: 'No pudimos subir la imagen. Intenta de nuevo.' });
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain(SECRET);
    expect(logger.error).toHaveBeenCalledWith({ errorName: 'Error', httpCode: 401 }, expect.any(String));
  });

  it('fails with 502 when the provider answers without a url', async () => {
    const storage = createCloudinaryStorage({ client: fakeClient({ result: {} }).client, logger: silentLogger() });
    await expect(storage.upload(Buffer.from('x'), { folder: 'exercises' })).rejects.toMatchObject({ statusCode: 502 });
  });

  it('removes by public id and surfaces failures as 502', async () => {
    const { client, destroy } = fakeClient();
    const storage = createCloudinaryStorage({ client, logger: silentLogger() });
    await storage.remove('exercises/abc');
    expect(destroy).toHaveBeenCalledWith('exercises/abc', { resource_type: 'image', invalidate: true });

    destroy.mockRejectedValueOnce(new Error(`boom ${SECRET}`));
    const failure = await storage.remove('exercises/abc').catch((error: unknown) => error);
    expect(failure).toMatchObject({ statusCode: 502 });
    expect((failure as Error).message).not.toContain(SECRET);
  });
});

describe('createStubStorage', () => {
  it('returns fake urls, remembers what was uploaded and removed, and never touches the network', async () => {
    const storage = createStubStorage();
    const first = await storage.upload(Buffer.from('a'), { folder: 'exercises' });
    const second = await storage.upload(Buffer.from('b'), { folder: 'exercises' });

    expect(first.url).toBe(`https://stub.invalid/${first.publicId}`);
    expect(first.publicId).toMatch(/^exercises\/[0-9a-f-]{36}$/);
    expect(first.publicId).not.toBe(second.publicId);
    expect(storage.uploaded).toHaveLength(2);

    await storage.remove(first.publicId);
    expect(storage.removed).toEqual([first.publicId]);
  });
});

describe('createStorage', () => {
  it('falls back to the stub, warning once, when there are no credentials', () => {
    const logger = silentLogger();
    const storage = createStorage({ env: createTestEnv(), logger });
    expect('uploaded' in storage).toBe(true);
    expect(logger.warn).toHaveBeenCalledTimes(1);
  });

  it('builds the real storage when credentials exist', () => {
    const logger = silentLogger();
    const storage = createStorage({
      env: createTestEnv({
        CLOUDINARY_CLOUD_NAME: 'demo',
        CLOUDINARY_API_KEY: '123456789012345',
        CLOUDINARY_API_SECRET: SECRET,
      }),
      logger,
    });
    expect('uploaded' in storage).toBe(false);
    expect(logger.warn).not.toHaveBeenCalled();
  });
});
