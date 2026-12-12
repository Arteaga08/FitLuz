import type { TelegramLinkDto, TelegramStatusDto } from '@app/shared';
import { api } from './client';

const telegramApi = {
  status: () => api.get<TelegramStatusDto>('/telegram'),
  /** A one-use link that lasts 10 minutes. */
  createLink: () => api.post<TelegramLinkDto>('/telegram/link'),
  unlink: () => api.delete('/telegram/link'),
};

export { telegramApi };
