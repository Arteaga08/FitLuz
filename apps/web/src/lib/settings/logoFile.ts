import { ApiError, toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';

const text = messages.settings.logo;
// Copy of the API limits (apps/api/src/config/library.ts): a first look before uploading.
const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const LOGO_MAX_BYTES = 2 * 1024 * 1024;

const checkLogoFile = (file: { type: string; size: number }): string | null =>
  LOGO_TYPES.includes(file.type) && file.size <= LOGO_MAX_BYTES ? null : text.wrongType;

// The API's own 4xx messages are already written for her.
const toLogoError = (error: unknown, fallback: string): string => {
  if (!(error instanceof ApiError)) return fallback;
  if (error.status === 413) return text.wrongType;
  if (error.status === 429) return text.tooMany;
  return error.status >= 500 ? fallback : toErrorMessage(error);
};

export { checkLogoFile, LOGO_TYPES, toLogoError };
