import type { SettingsDto } from '@app/shared';
import { api } from './client';

const settingsApi = {
  get: () => api.get<SettingsDto>('/settings'),
};

export { settingsApi };
