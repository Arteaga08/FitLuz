import { randomUUID } from 'node:crypto';

const VIDEO_KEY_PREFIX = 'workout-videos/';
// The one shape of key the app ever creates: a random v4 uuid under the prefix, nothing about the patient or the day.
const VIDEO_KEY_PATTERN = /^workout-videos\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
// Signed urls live 10 minutes: long enough to upload on a slow connection, too short to be worth sharing.
const VIDEO_URL_TTL_SECONDS = 600;

type VideoContentType = 'video/mp4' | 'video/webm';
type VideoObject = { sizeBytes: number; contentType: string };

// The url is a secret while it lives: callers never store it nor log it.
type SignedUpload = { url: string; headers: Record<string, string>; expiresAt: Date };
type SignedRead = { url: string; expiresAt: Date };

// What the services know about video files. Cloudflare R2 in production, an in-memory bucket in development and test.
// The isolation between patients lives in the database: a key is only signed after its owner was checked.
type VideoStorage = {
  signUpload: (input: { key: string; contentType: VideoContentType; sizeBytes: number }) => Promise<SignedUpload>;
  signRead: (input: { key: string }) => Promise<SignedRead>;
  // null when the object does not exist.
  head: (key: string) => Promise<VideoObject | null>;
  // Inclusive byte range, like the HTTP Range header. null when the object does not exist.
  readRange: (key: string, start: number, end: number) => Promise<Buffer | null>;
  // Deleting an object that is already gone is not an error.
  remove: (key: string) => Promise<void>;
};

const createVideoKey = (): string => `${VIDEO_KEY_PREFIX}${randomUUID()}`;
const isVideoKey = (key: string): boolean => VIDEO_KEY_PATTERN.test(key);

export { VIDEO_KEY_PATTERN, VIDEO_KEY_PREFIX, VIDEO_URL_TTL_SECONDS, createVideoKey, isVideoKey };
export type { SignedRead, SignedUpload, VideoContentType, VideoObject, VideoStorage };
