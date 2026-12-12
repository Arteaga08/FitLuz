import type { SettingsDto } from '@app/shared';
import type { SettingsChanges } from '@/lib/settings/settingsForm';
import { api } from './client';

const settingsApi = {
  get: () => api.get<SettingsDto>('/settings'),
  update: (changes: SettingsChanges) => api.patch<SettingsDto>('/settings', changes),
  uploadLogo: (file: File) => {
    const body = new FormData();
    body.append('logo', file);
    return api.upload<SettingsDto>('/settings/logo', body);
  },
  removeLogo: () => api.delete<SettingsDto>('/settings/logo'),
};

export { settingsApi };
