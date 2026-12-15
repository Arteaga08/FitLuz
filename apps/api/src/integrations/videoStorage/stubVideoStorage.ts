import { assertByteRange, assertVideoKey } from './videoStorageGuards';
import { VIDEO_KEY_PREFIX, VIDEO_URL_TTL_SECONDS } from './videoStoragePort';
import type { VideoObject, VideoStorage } from './videoStoragePort';

type StoredObject = { body: Buffer; contentType: string };
type IssuedUpload = { contentType: string; sizeBytes: number; expiresAt: Date };

// Where the fake bucket route listens, under /api/v1. It only exists outside production, with the stub.
const FAKE_BUCKET_PATH = '/dev/video-bucket';

// The fake bucket: what a PUT to R2 would have left. Tests and the local upload route fill it.
type FakeBucket = {
  put: (key: string, body: Buffer, contentType: string) => void;
  keys: () => string[];
};

type StubVideoStorage = VideoStorage & {
  readonly bucket: FakeBucket;
  // Keys removed, so tests can assert on them.
  readonly removed: string[];
  // What R2 does with a presigned PUT: it takes the object only if the type and the length are the ones that were signed
  // and the url has not expired. false is a refusal (403 in R2).
  receiveUpload: (key: string, upload: { body: Buffer; contentType: string }) => boolean;
  // The object, for the local route that stands in for a signed GET.
  download: (key: string) => StoredObject | null;
};

type StubOptions = {
  now?: () => Date;
  // Where the browser should send the signed urls. Development points it at this API.
  baseUrl?: string;
};

const createStubVideoStorage = ({ now = () => new Date(), baseUrl = 'https://stub.invalid' }: StubOptions = {}): StubVideoStorage => {
  const objects = new Map<string, StoredObject>();
  const issued = new Map<string, IssuedUpload>();
  const removed: string[] = [];
  const expiryFrom = (issuedAt: Date) => new Date(issuedAt.getTime() + VIDEO_URL_TTL_SECONDS * 1000);
  const urlOf = (key: string, operation: 'put' | 'get') =>
    `${baseUrl}/api/v1${FAKE_BUCKET_PATH}/${key.slice(VIDEO_KEY_PREFIX.length)}?op=${operation}`;

  const bucket: FakeBucket = {
    put: (key, body, contentType) => {
      assertVideoKey(key);
      objects.set(key, { body, contentType });
    },
    keys: () => [...objects.keys()],
  };

  const signUpload: VideoStorage['signUpload'] = async ({ key, contentType, sizeBytes }) => {
    assertVideoKey(key);
    const expiresAt = expiryFrom(now());
    issued.set(key, { contentType, sizeBytes, expiresAt });
    return { url: urlOf(key, 'put'), headers: { 'Content-Type': contentType }, expiresAt };
  };

  const signRead: VideoStorage['signRead'] = async ({ key }) => {
    assertVideoKey(key);
    return { url: urlOf(key, 'get'), expiresAt: expiryFrom(now()) };
  };

  const head: VideoStorage['head'] = async (key) => {
    assertVideoKey(key);
    const object = objects.get(key);
    const result: VideoObject | null = object ? { sizeBytes: object.body.length, contentType: object.contentType } : null;
    return result;
  };

  const readRange: VideoStorage['readRange'] = async (key, start, end) => {
    assertVideoKey(key);
    assertByteRange(start, end);
    const object = objects.get(key);
    return object ? object.body.subarray(start, end + 1) : null;
  };

  const remove: VideoStorage['remove'] = async (key) => {
    assertVideoKey(key);
    objects.delete(key);
    removed.push(key);
  };

  const receiveUpload: StubVideoStorage['receiveUpload'] = (key, { body, contentType }) => {
    assertVideoKey(key);
    const allowed = issued.get(key);
    if (!allowed || allowed.expiresAt <= now()) return false;
    if (allowed.contentType !== contentType || allowed.sizeBytes !== body.length) return false;
    objects.set(key, { body, contentType });
    return true;
  };

  const download: StubVideoStorage['download'] = (key) => {
    assertVideoKey(key);
    return objects.get(key) ?? null;
  };

  return { signUpload, signRead, head, readRange, remove, bucket, removed, receiveUpload, download };
};

export { FAKE_BUCKET_PATH, createStubVideoStorage };
export type { FakeBucket, StubVideoStorage };
