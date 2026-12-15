import { AwsClient } from 'aws4fetch';
import type { VideoStorageCredentials } from '../../config/env';
import type { Logger } from '../../config/logger';
import { AppError } from '../../utils/AppError';
import { assertByteRange, assertVideoKey } from './videoStorageGuards';
import { VIDEO_URL_TTL_SECONDS } from './videoStoragePort';
import type { VideoStorage } from './videoStoragePort';

type R2VideoStorageDeps = {
  credentials: VideoStorageCredentials;
  logger: Pick<Logger, 'error'>;
  // Injected so tests never reach the network.
  fetch?: typeof globalThis.fetch;
  now?: () => Date;
};

const PROVIDER_FAILED_MESSAGE = 'No pudimos procesar el video. Intenta de nuevo.';

// Provider bodies and urls carry the key and request details: only the operation and the HTTP status are logged.
const failure = (logger: Pick<Logger, 'error'>, operation: string, status?: number): AppError => {
  logger.error({ operation, ...(status === undefined ? {} : { status }) }, 'Video storage request failed');
  return new AppError(PROVIDER_FAILED_MESSAGE, 502);
};

const createR2VideoStorage = ({
  credentials,
  logger,
  fetch: send = globalThis.fetch,
  now = () => new Date(),
}: R2VideoStorageDeps): VideoStorage => {
  const client = new AwsClient({
    accessKeyId: credentials.accessKeyId,
    secretAccessKey: credentials.secretAccessKey,
    service: 's3',
    region: 'auto',
  });
  const endpoint = `https://${credentials.accountId}.r2.cloudflarestorage.com/${credentials.bucket}`;
  const expiryFrom = (issuedAt: Date) => new Date(issuedAt.getTime() + VIDEO_URL_TTL_SECONDS * 1000);
  // aws4fetch wants the signing instant as an ISO basic string, e.g. 20261215T120000Z.
  const stamp = (date: Date) => date.toISOString().replace(/[:-]|\.\d{3}/g, '');

  // A presigned url: the signature goes in the query, so the browser needs no secret. Content-Type and Content-Length
  // are signed headers: R2 refuses the PUT when they differ.
  const presign = async (
    method: 'PUT' | 'GET',
    key: string,
    options: { query?: Record<string, string>; headers?: Record<string, string>; issuedAt: Date },
  ): Promise<string> => {
    const url = new URL(`${endpoint}/${key}`);
    url.searchParams.set('X-Amz-Expires', String(VIDEO_URL_TTL_SECONDS));
    Object.entries(options.query ?? {}).forEach(([name, value]) => url.searchParams.set(name, value));
    const signed = await client.sign(url.toString(), {
      method,
      headers: options.headers ?? {},
      aws: { signQuery: true, allHeaders: true, datetime: stamp(options.issuedAt) },
    });
    return signed.url;
  };

  // Server-side calls carry the signature in the Authorization header.
  const call = async (operation: string, method: string, key: string, headers: Record<string, string> = {}): Promise<Response> => {
    try {
      const request = await client.sign(`${endpoint}/${key}`, { method, headers });
      return await send(request);
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw failure(logger, operation);
    }
  };

  const signUpload: VideoStorage['signUpload'] = async ({ key, contentType, sizeBytes }) => {
    assertVideoKey(key);
    const issuedAt = now();
    const headers = { 'Content-Type': contentType, 'Content-Length': String(sizeBytes) };
    const url = await presign('PUT', key, { headers, issuedAt });
    // The browser sets Content-Length itself; only the type is for the client to send.
    return { url, headers: { 'Content-Type': contentType }, expiresAt: expiryFrom(issuedAt) };
  };

  const signRead: VideoStorage['signRead'] = async ({ key }) => {
    assertVideoKey(key);
    const issuedAt = now();
    const url = await presign('GET', key, {
      query: { 'response-content-disposition': 'inline', 'response-cache-control': 'no-store' },
      issuedAt,
    });
    return { url, expiresAt: expiryFrom(issuedAt) };
  };

  const head: VideoStorage['head'] = async (key) => {
    assertVideoKey(key);
    const response = await call('head', 'HEAD', key);
    if (response.status === 404) return null;
    if (!response.ok) throw failure(logger, 'head', response.status);
    const sizeBytes = Number(response.headers.get('content-length'));
    if (!Number.isInteger(sizeBytes) || sizeBytes < 0) throw failure(logger, 'head', response.status);
    return { sizeBytes, contentType: response.headers.get('content-type') ?? '' };
  };

  const readRange: VideoStorage['readRange'] = async (key, start, end) => {
    assertVideoKey(key);
    assertByteRange(start, end);
    const response = await call('readRange', 'GET', key, { Range: `bytes=${start}-${end}` });
    if (response.status === 404) return null;
    if (!response.ok) throw failure(logger, 'readRange', response.status);
    return Buffer.from(await response.arrayBuffer());
  };

  const remove: VideoStorage['remove'] = async (key) => {
    assertVideoKey(key);
    const response = await call('remove', 'DELETE', key);
    if (!response.ok && response.status !== 404) throw failure(logger, 'remove', response.status);
  };

  return { signUpload, signRead, head, readRange, remove };
};

export { createR2VideoStorage };
