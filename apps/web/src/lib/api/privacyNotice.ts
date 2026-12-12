import type { PrivacyNoticeDto, PrivacyNoticeListItem, PublicNoticeView } from '@app/shared';
import { api } from './client';

const privacyNoticeApi = {
  /** Every published version, newest first, without the text. */
  list: () => api.get<PrivacyNoticeListItem[]>('/privacy-notices'),
  /** The text of the current version. */
  current: () => api.get<PublicNoticeView>('/public/privacy-notice'),
  publish: (text: string) => api.post<PrivacyNoticeDto>('/privacy-notices', { text }),
};

export { privacyNoticeApi };
