import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VideoUploadError, putVideo } from './videoUpload';

class FakeXhr {
  static last: FakeXhr;
  headers: Record<string, string> = {};
  method = '';
  url = '';
  status = 0;
  timeout = 0;
  sent: Blob | null = null;
  upload: { onprogress: ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;
  constructor() {
    FakeXhr.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: Blob) {
    this.sent = body;
  }
  abort() {
    this.onabort?.();
  }
}

const blob = new Blob(['video']);
const options = (overrides: Partial<Parameters<typeof putVideo>[0]> = {}) => ({
  url: 'https://bucket.example/workout-videos/abc',
  blob,
  contentType: 'video/mp4',
  onProgress: vi.fn(),
  signal: new AbortController().signal,
  ...overrides,
});

beforeEach(() => vi.stubGlobal('XMLHttpRequest', FakeXhr));
afterEach(() => vi.unstubAllGlobals());

describe('putVideo', () => {
  it('PUTs the video with the signed content type and reports the progress', async () => {
    const onProgress = vi.fn();
    const done = putVideo(options({ onProgress }));
    const xhr = FakeXhr.last;
    expect(xhr.method).toBe('PUT');
    expect(xhr.headers['Content-Type']).toBe('video/mp4');
    expect(xhr.sent).toBe(blob);
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 25, total: 100 });
    xhr.status = 200;
    xhr.onload?.();
    await expect(done).resolves.toBeUndefined();
    expect(onProgress.mock.calls.map(([value]) => value)).toEqual([25, 100]);
  });

  it('rejects as refused when the storage does not accept it', async () => {
    const done = putVideo(options());
    FakeXhr.last.status = 403;
    FakeXhr.last.onload?.();
    await expect(done).rejects.toMatchObject({ kind: 'refused' });
  });

  it('rejects as network when the connection fails or times out', async () => {
    const failed = putVideo(options());
    FakeXhr.last.onerror?.();
    await expect(failed).rejects.toMatchObject({ kind: 'network' });
    const slow = putVideo(options());
    FakeXhr.last.ontimeout?.();
    await expect(slow).rejects.toBeInstanceOf(VideoUploadError);
  });

  it('aborts when the signal fires, and does not even start when it already did', async () => {
    const controller = new AbortController();
    const done = putVideo(options({ signal: controller.signal }));
    controller.abort();
    await expect(done).rejects.toMatchObject({ kind: 'aborted' });
    await expect(putVideo(options({ signal: controller.signal }))).rejects.toMatchObject({ kind: 'aborted' });
  });
});
