import type { Writable } from 'node:stream';
import type { Logger } from '../../config/logger';
import { AppError } from '../../utils/AppError';
import type { StoragePort } from './storagePort';

type UploadCallback = (error: unknown, result?: unknown) => void;

// The slice of cloudinary.v2 used here: injected so tests never reach the network.
type CloudinaryClient = {
  uploader: {
    upload_stream: (options: Record<string, unknown>, callback: UploadCallback) => Writable;
    destroy: (publicId: string, options: Record<string, unknown>) => Promise<unknown>;
  };
};

type CloudinaryStorageDeps = { client: CloudinaryClient; logger: Pick<Logger, 'error'> };

const UPLOAD_FAILED_MESSAGE = 'No pudimos subir la imagen. Intenta de nuevo.';
const REMOVE_FAILED_MESSAGE = 'No pudimos borrar la imagen anterior.';
const UPLOAD_TIMEOUT_MS = 30_000;
// Second barrier after the server already checked the real bytes.
const ALLOWED_FORMATS = ['jpg', 'png', 'webp', 'gif'];

const readUrl = (result: unknown): { url: string; publicId: string } | null => {
  const { secure_url: url, public_id: publicId } = (result ?? {}) as { secure_url?: unknown; public_id?: unknown };
  return typeof url === 'string' && typeof publicId === 'string' ? { url, publicId } : null;
};

// Provider messages can carry request details: only the error name and HTTP code are logged.
const describeError = (error: unknown): { errorName: string; httpCode?: number } => {
  const { name, http_code: httpCode } = (error ?? {}) as { name?: unknown; http_code?: unknown };
  return {
    errorName: typeof name === 'string' ? name : 'UnknownError',
    ...(typeof httpCode === 'number' ? { httpCode } : {}),
  };
};

const createCloudinaryStorage = ({ client, logger }: CloudinaryStorageDeps): StoragePort => {
  const upload: StoragePort['upload'] = (buffer, { folder }) =>
    new Promise((resolve, reject) => {
      const fail = (error: unknown) => {
        logger.error(describeError(error), 'Image upload failed');
        reject(new AppError(UPLOAD_FAILED_MESSAGE, 502));
      };
      const stream = client.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          allowed_formats: ALLOWED_FORMATS,
          unique_filename: true,
          overwrite: false,
          timeout: UPLOAD_TIMEOUT_MS,
        },
        (error, result) => {
          const image = error ? null : readUrl(result);
          if (image) resolve(image);
          else fail(error ?? new Error('Missing upload result'));
        },
      );
      stream.on('error', fail);
      stream.end(buffer);
    });

  const remove: StoragePort['remove'] = async (publicId) => {
    try {
      await client.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
    } catch (error) {
      logger.error(describeError(error), 'Image removal failed');
      throw new AppError(REMOVE_FAILED_MESSAGE, 502);
    }
  };

  return { upload, remove };
};

export { createCloudinaryStorage };
export type { CloudinaryClient };
