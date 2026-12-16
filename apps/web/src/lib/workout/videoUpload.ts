type UploadFailure = 'aborted' | 'network' | 'refused';

class VideoUploadError extends Error {
  constructor(readonly kind: UploadFailure) {
    super(kind);
    this.name = 'VideoUploadError';
  }
}

type PutVideoOptions = {
  url: string;
  blob: Blob;
  contentType: string;
  /** Whole percent, 0 to 100. */
  onProgress: (percent: number) => void;
  signal: AbortSignal;
};

// The presigned url lasts 10 minutes: past that, the storage would refuse it anyway.
const UPLOAD_TIMEOUT_MS = 9 * 60 * 1000;

/** Sends the video straight to the storage. XMLHttpRequest, not fetch: it is the one that tells how much has gone. */
const putVideo = ({ url, blob, contentType, onProgress, signal }: PutVideoOptions): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new VideoUploadError('aborted'));
      return;
    }
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    request.timeout = UPLOAD_TIMEOUT_MS;
    // Signed with the url: a different type is a refusal.
    request.setRequestHeader('Content-Type', contentType);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new VideoUploadError('refused'));
      }
    };
    request.onerror = () => reject(new VideoUploadError('network'));
    request.ontimeout = () => reject(new VideoUploadError('network'));
    request.onabort = () => reject(new VideoUploadError('aborted'));
    signal.addEventListener('abort', () => request.abort(), { once: true });
    request.send(blob);
  });

export { VideoUploadError, putVideo };
export type { UploadFailure };
