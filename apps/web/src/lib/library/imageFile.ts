import { ApiError, toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { IMAGE_MAX_BYTES, MB } from './limits';

const text = messages.library.photo;

// A first look before uploading. The API reads the real bytes and has the last word.
const checkImageFile = (file: { type: string; size: number }): string | null => {
  const limit = IMAGE_MAX_BYTES[file.type];
  if (!limit) return text.wrongType;
  return file.size > limit ? text.tooHeavy(limit / MB) : null;
};

// What to say when the upload fails. The API's own 4xx messages are already written for her.
const toPhotoError = (error: unknown): string => {
  if (!(error instanceof ApiError)) return text.failed;
  if (error.status === 413) return text.serverTooHeavy;
  if (error.status === 429) return text.tooMany;
  return error.status >= 500 ? text.failed : toErrorMessage(error);
};

export { checkImageFile, toPhotoError };
