import type { OverviewDto } from '@app/shared';
import { api } from './client';

const overviewApi = {
  /** What needs attention today. */
  get: () => api.get<OverviewDto>('/overview'),
};

export { overviewApi };
