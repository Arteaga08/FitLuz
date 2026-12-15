import { assertByteRange, assertVideoKey } from './videoStorageGuards';
import { VIDEO_URL_TTL_SECONDS } from './videoStoragePort';
import type { VideoObject, VideoStorage } from './videoStoragePort';

type StoredObject = { body: Buffer; contentType: string };

// The fake bucket: what a PUT to R2 would have left. Tests and the local upload route fill it.
type FakeBucket = {
  put: (key: string, body: Buffer, contentType: string) => void;
  keys: () => string[];
};

type StubVideoStorage = VideoStorage & {
  readonly bucket: FakeBucket;
  // Keys removed, so tests can assert on them.
  readonly removed: string[];
};

const createStubVideoStorage = ({ now = () => new Date() }: { now?: () => Date } = {}): StubVideoStorage => {
  const objects = new Map<string, StoredObject>();
  const removed: string[] = [];
  const expiryFrom = (issuedAt: Date) => new Date(issuedAt.getTime() + VIDEO_URL_TTL_SECONDS * 1000);

  const bucket: FakeBucket = {
    put: (key, body, contentType) => {
      assertVideoKey(key);
      objects.set(key, { body, contentType });
    },
    keys: () => [...objects.keys()],
  };

  const signUpload: VideoStorage['signUpload'] = async ({ key, contentType }) => {
    assertVideoKey(key);
    return { url: `https://stub.invalid/${key}?op=put`, headers: { 'Content-Type': contentType }, expiresAt: expiryFrom(now()) };
  };

  const signRead: VideoStorage['signRead'] = async ({ key }) => {
    assertVideoKey(key);
    return { url: `https://stub.invalid/${key}?op=get`, expiresAt: expiryFrom(now()) };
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

  return { signUpload, signRead, head, readRange, remove, bucket, removed };
};

export { createStubVideoStorage };
export type { FakeBucket, StubVideoStorage };
