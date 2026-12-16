import { describe, expect, it, vi } from 'vitest';
import { createR2VideoStorage } from '../../src/integrations/videoStorage/r2VideoStorage';
import { createStubVideoStorage } from '../../src/integrations/videoStorage/stubVideoStorage';
import { createVideoStorage } from '../../src/integrations/videoStorage/createVideoStorage';
import { createVideoKey, isVideoKey } from '../../src/integrations/videoStorage/videoStoragePort';
import type { VideoStorage } from '../../src/integrations/videoStorage/videoStoragePort';
import { createTestEnv } from '../helpers/testEnv';

const ACCOUNT_ID = 'a'.repeat(32);
const SECRET = 'r2-secret-that-must-not-leak';
const CREDENTIALS = { accountId: ACCOUNT_ID, accessKeyId: 'AKIDEXAMPLE', secretAccessKey: SECRET, bucket: 'fitluz-videos' };
const KEY = 'workout-videos/3f2b8c1e-5d4a-4e7b-9c1d-2a6f8e0b7c34';
const NOW = new Date('2026-12-15T12:00:00Z');
const silentLogger = () => ({ error: vi.fn(), warn: vi.fn() });

type FetchCall = { method: string; url: string; headers: Headers };
const fakeFetch = (respond: (call: FetchCall) => Response) => {
  const calls: FetchCall[] = [];
  const fetch = vi.fn(async (input: Request | string | URL) => {
    const request = input as Request;
    const call = { method: request.method, url: request.url, headers: request.headers };
    calls.push(call);
    return respond(call);
  });
  return { fetch: fetch as unknown as typeof globalThis.fetch, calls };
};

const build = (respond: (call: FetchCall) => Response = () => new Response(null, { status: 204 })) => {
  const { fetch, calls } = fakeFetch(respond);
  const logger = silentLogger();
  const storage = createR2VideoStorage({ credentials: CREDENTIALS, fetch, logger, now: () => NOW });
  return { storage, calls, logger };
};

describe('video keys', () => {
  it('creates an opaque key with no patient, exercise or date in it', () => {
    const key = createVideoKey();
    expect(key).toMatch(/^workout-videos\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(createVideoKey()).not.toBe(key);
  });

  it.each([KEY])('accepts %s', (key) => expect(isVideoKey(key)).toBe(true));
  it.each(['', 'workout-videos/', 'workout-videos/../secrets', 'other/3f2b8c1e-5d4a-4e7b-9c1d-2a6f8e0b7c34', `${KEY}/extra`, `${KEY}?x=1`, `/${KEY}`])(
    'rejects %s',
    (key) => expect(isVideoKey(key)).toBe(false),
  );
});

describe('createR2VideoStorage signing', () => {
  it('signs a PUT of 10 minutes for the R2 endpoint, with the content type and length bound', async () => {
    const { storage, calls } = build();
    const result = await storage.signUpload({ key: KEY, contentType: 'video/mp4', sizeBytes: 20_000_000 });
    const url = new URL(result.url);
    expect(url.origin).toBe(`https://${ACCOUNT_ID}.r2.cloudflarestorage.com`);
    expect(url.pathname).toBe(`/fitluz-videos/${KEY}`);
    expect(url.searchParams.get('X-Amz-Expires')).toBe('600');
    expect(url.searchParams.get('X-Amz-Algorithm')).toBe('AWS4-HMAC-SHA256');
    expect(url.searchParams.get('X-Amz-Date')).toBe('20261215T120000Z');
    const signedHeaders = url.searchParams.get('X-Amz-SignedHeaders')?.split(';') ?? [];
    expect(signedHeaders).toEqual(expect.arrayContaining(['content-type', 'content-length', 'host']));
    expect(result.headers).toEqual({ 'Content-Type': 'video/mp4' });
    expect(result.expiresAt).toEqual(new Date('2026-12-15T12:10:00Z'));
    expect(calls).toHaveLength(0);
  });

  it('does not put the secret in the signed url', async () => {
    const { storage } = build();
    const { url } = await storage.signUpload({ key: KEY, contentType: 'video/webm', sizeBytes: 1000 });
    expect(url).not.toContain(SECRET);
  });

  it('signs a different url for a different content type or size', async () => {
    const { storage } = build();
    const base = await storage.signUpload({ key: KEY, contentType: 'video/mp4', sizeBytes: 1000 });
    const otherType = await storage.signUpload({ key: KEY, contentType: 'video/webm', sizeBytes: 1000 });
    const otherSize = await storage.signUpload({ key: KEY, contentType: 'video/mp4', sizeBytes: 1001 });
    const signature = (url: string) => new URL(url).searchParams.get('X-Amz-Signature');
    expect(signature(otherType.url)).not.toBe(signature(base.url));
    expect(signature(otherSize.url)).not.toBe(signature(base.url));
  });

  it('signs a GET of 10 minutes that plays inline and is never cached', async () => {
    const { storage } = build();
    const result = await storage.signRead({ key: KEY });
    const url = new URL(result.url);
    expect(url.pathname).toBe(`/fitluz-videos/${KEY}`);
    expect(url.searchParams.get('X-Amz-Expires')).toBe('600');
    expect(url.searchParams.get('response-content-disposition')).toBe('inline');
    expect(url.searchParams.get('response-cache-control')).toBe('no-store');
    expect(result.expiresAt).toEqual(new Date('2026-12-15T12:10:00Z'));
  });

  it.each(['workout-videos/../x', '', 'otro/abc', `${KEY}/../..`])('refuses to sign the key %s', async (key) => {
    const { storage, calls } = build();
    await expect(storage.signUpload({ key, contentType: 'video/mp4', sizeBytes: 1 })).rejects.toMatchObject({ statusCode: 500 });
    await expect(storage.signRead({ key })).rejects.toMatchObject({ statusCode: 500 });
    await expect(storage.head(key)).rejects.toMatchObject({ statusCode: 500 });
    await expect(storage.readRange(key, 0, 15)).rejects.toMatchObject({ statusCode: 500 });
    await expect(storage.remove(key)).rejects.toMatchObject({ statusCode: 500 });
    expect(calls).toHaveLength(0);
  });
});

describe('createR2VideoStorage requests', () => {
  it('reads the size and type with a signed HEAD', async () => {
    const { storage, calls } = build(() => new Response(null, { status: 200, headers: { 'content-length': '2048', 'content-type': 'video/mp4' } }));
    await expect(storage.head(KEY)).resolves.toEqual({ sizeBytes: 2048, contentType: 'video/mp4' });
    expect(calls[0]?.method).toBe('HEAD');
    expect(calls[0]?.url).toBe(`https://${ACCOUNT_ID}.r2.cloudflarestorage.com/fitluz-videos/${KEY}`);
    expect(calls[0]?.headers.get('authorization')).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\//);
  });

  it('answers null when the object does not exist', async () => {
    const { storage } = build(() => new Response(null, { status: 404 }));
    await expect(storage.head(KEY)).resolves.toBeNull();
    await expect(storage.readRange(KEY, 0, 15)).resolves.toBeNull();
  });

  it('reads a byte range with a signed GET', async () => {
    const { storage, calls } = build(() => new Response(Buffer.from('....ftypisom....'), { status: 206 }));
    const bytes = await storage.readRange(KEY, 0, 15);
    expect(bytes?.toString('latin1')).toBe('....ftypisom....');
    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.headers.get('range')).toBe('bytes=0-15');
  });

  it('refuses a range that is not valid', async () => {
    const { storage, calls } = build();
    await expect(storage.readRange(KEY, 10, 5)).rejects.toMatchObject({ statusCode: 500 });
    await expect(storage.readRange(KEY, -1, 5)).rejects.toMatchObject({ statusCode: 500 });
    expect(calls).toHaveLength(0);
  });

  it('deletes with a signed DELETE and accepts an object that was already gone', async () => {
    const { storage, calls } = build();
    await expect(storage.remove(KEY)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe('DELETE');
    const gone = build(() => new Response(null, { status: 404 }));
    await expect(gone.storage.remove(KEY)).resolves.toBeUndefined();
  });

  it('turns a provider failure into a plain 502 and logs only the status', async () => {
    const { storage, logger } = build(() => new Response(`<Error>secret detail ${KEY}</Error>`, { status: 500 }));
    await expect(storage.remove(KEY)).rejects.toMatchObject({ statusCode: 502, message: expect.not.stringContaining(KEY) });
    await expect(storage.head(KEY)).rejects.toMatchObject({ statusCode: 502 });
    await expect(storage.readRange(KEY, 0, 15)).rejects.toMatchObject({ statusCode: 502 });
    const logged = JSON.stringify(logger.error.mock.calls);
    expect(logged).toContain('500');
    expect(logged).not.toContain(KEY);
    expect(logged).not.toContain(SECRET);
  });

  it('turns a network failure into a plain 502 without logging the url', async () => {
    const logger = silentLogger();
    const failing = vi.fn(async () => {
      throw new TypeError(`fetch failed for ${KEY}`);
    }) as unknown as typeof globalThis.fetch;
    const storage = createR2VideoStorage({ credentials: CREDENTIALS, fetch: failing, logger, now: () => NOW });
    await expect(storage.head(KEY)).rejects.toMatchObject({ statusCode: 502 });
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain(KEY);
  });
});

describe('createStubVideoStorage', () => {
  const upload = (storage: VideoStorage & ReturnType<typeof createStubVideoStorage>, key = KEY) =>
    storage.bucket.put(key, Buffer.from('....ftypisom....'), 'video/mp4');

  it('signs urls that cannot reach a real bucket', async () => {
    const storage = createStubVideoStorage({ now: () => NOW });
    const put = await storage.signUpload({ key: KEY, contentType: 'video/mp4', sizeBytes: 100 });
    const get = await storage.signRead({ key: KEY });
    expect(new URL(put.url).hostname).toBe('stub.invalid');
    expect(new URL(get.url).hostname).toBe('stub.invalid');
    expect(put.headers).toEqual({ 'Content-Type': 'video/mp4' });
    expect(put.expiresAt).toEqual(new Date('2026-12-15T12:10:00Z'));
  });

  it('keeps a fake bucket in memory for head, range and remove', async () => {
    const storage = createStubVideoStorage({ now: () => NOW });
    await expect(storage.head(KEY)).resolves.toBeNull();
    upload(storage);
    await expect(storage.head(KEY)).resolves.toEqual({ sizeBytes: 16, contentType: 'video/mp4' });
    expect((await storage.readRange(KEY, 4, 7))?.toString('latin1')).toBe('ftyp');
    expect((await storage.readRange(KEY, 0, 99))?.length).toBe(16);
    await storage.remove(KEY);
    expect(storage.removed).toEqual([KEY]);
    await expect(storage.head(KEY)).resolves.toBeNull();
    await expect(storage.readRange(KEY, 0, 3)).resolves.toBeNull();
    await expect(storage.remove(KEY)).resolves.toBeUndefined();
  });

  it('applies the same key rule as the real one', async () => {
    const storage = createStubVideoStorage({ now: () => NOW });
    await expect(storage.signRead({ key: 'x/../y' })).rejects.toMatchObject({ statusCode: 500 });
    await expect(storage.remove('x')).rejects.toMatchObject({ statusCode: 500 });
  });

  it('lists what is stored so tests can assert there is nothing left over', () => {
    const storage = createStubVideoStorage({ now: () => NOW });
    upload(storage);
    expect(storage.bucket.keys()).toEqual([KEY]);
  });
});

describe('createVideoStorage', () => {
  it('uses the stub without credentials and warns', () => {
    const logger = silentLogger();
    const storage = createVideoStorage({ env: createTestEnv(), logger });
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect('bucket' in storage).toBe(true);
  });

  // A phone opening the app by the machine's address would send the PUT to its own localhost and never reach the API.
  it('points the stub urls at the host the app was opened from, on the API port', async () => {
    const env = createTestEnv({ CLIENT_URL: 'http://192.168.1.20:3100', PORT: '4000' });
    const storage = createVideoStorage({ env, logger: silentLogger() });
    const { url } = await storage.signUpload({ key: KEY, contentType: 'video/webm', sizeBytes: 10 });
    expect(new URL(url).origin).toBe('http://192.168.1.20:4000');
  });

  it('keeps localhost when the app is opened from localhost', async () => {
    const storage = createVideoStorage({ env: createTestEnv({ PORT: '4000' }), logger: silentLogger() });
    const { url } = await storage.signUpload({ key: KEY, contentType: 'video/webm', sizeBytes: 10 });
    expect(new URL(url).origin).toBe('http://localhost:4000');
  });

  it('uses R2 with credentials', () => {
    const logger = silentLogger();
    const storage = createVideoStorage({
      env: createTestEnv({ R2_ACCOUNT_ID: ACCOUNT_ID, R2_ACCESS_KEY_ID: 'AKIDEXAMPLE', R2_SECRET_ACCESS_KEY: SECRET, R2_BUCKET: 'fitluz-videos' }),
      logger,
    });
    expect(logger.warn).not.toHaveBeenCalled();
    expect('bucket' in storage).toBe(false);
  });
});
